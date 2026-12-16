"use server";

import bcrypt from "bcryptjs";
import { randomBytes } from "node:crypto";
import { redirect } from "next/navigation";
import { createSession, currentUser, destroySession, hasPanitiaAccess, requireUser } from "@/lib/auth";
import { query, transaction } from "@/lib/db";
import { storeUpload, deleteUpload, isManagedUploadPath, readUpload } from "@/lib/storage";
import { recordActivity } from "@/lib/activity";

class ActionValidationError extends Error {}

function text(data: FormData, key: string): string {
  const value = data.get(key);
  return typeof value === "string" ? value.trim() : "";
}

function fail(path: string, message: string): never {
  redirect(`${path}?error=${encodeURIComponent(message)}`);
}

function isConnectionReset(error: unknown): boolean {
  return typeof error === "object" &&
    error !== null &&
    "code" in error &&
    error.code === "ECONNRESET";
}

function isMissingUploadError(error: unknown): boolean {
  if (typeof error !== "object" || error === null) {
    return false;
  }

  return ("name" in error && error.name === "NoSuchKey") ||
    ("Code" in error && error.Code === "NoSuchKey") ||
    ("code" in error && error.code === "NoSuchKey");
}

function isDuplicateEmailError(error: unknown): boolean {
  return typeof error === "object" &&
    error !== null &&
    "code" in error &&
    error.code === "23505" &&
    "constraint" in error &&
    error.constraint === "users_email_unique";
}

async function notify(userId: number, message: string) {
  await query(
    `INSERT INTO notifikasi (user_id, pesan, dibaca, created_at, updated_at)
     VALUES ($1, $2, FALSE, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)`,
    [userId, message],
  );
}

async function requirePanitia() {
  const user = await requireUser("panitia");
  if (!hasPanitiaAccess(user)) {
    redirect("/beranda");
  }
  return user;
}

async function validImage(
  file: File,
  allowedTypes: string[],
  bytes?: Uint8Array,
): Promise<boolean> {
  if (!file.size || !allowedTypes.includes(file.type)) {
    return false;
  }

  const signature = bytes ?? new Uint8Array(await file.slice(0, 12).arrayBuffer());
  if (file.type === "image/jpeg") {
    return signature.length >= 3 && signature[0] === 0xff && signature[1] === 0xd8 && signature[2] === 0xff;
  }
  if (file.type === "image/png") {
    return signature.length >= 8 &&
      signature[0] === 0x89 && signature[1] === 0x50 && signature[2] === 0x4e && signature[3] === 0x47 &&
      signature[4] === 0x0d && signature[5] === 0x0a && signature[6] === 0x1a && signature[7] === 0x0a;
  }
  if (file.type === "image/webp") {
    return signature.length >= 12 &&
      String.fromCharCode(...signature.slice(0, 4)) === "RIFF" &&
      String.fromCharCode(...signature.slice(8, 12)) === "WEBP";
  }

  return false;
}

async function runDetector(
  workId: number,
  fileName: string,
  contentType: string,
  bytes: Uint8Array,
) {
  try {
    const body = new FormData();
    const bodyBytes = new ArrayBuffer(bytes.byteLength);
    new Uint8Array(bodyBytes).set(bytes);
    const upload = new Blob([bodyBytes], { type: contentType });
    const driver = process.env.DETECTOR_DRIVER ?? "sightengine";
    let response: Response;

    if (driver === "service") {
      const endpoint = process.env.DETECTOR_URL;
      if (!endpoint) {
        throw new Error("DETECTOR_URL is required when DETECTOR_DRIVER=service.");
      }

      body.append("file", upload, fileName);
      response = await fetch(`${endpoint.replace(/\/+$/, "")}/detect`, {
        method: "POST",
        headers: process.env.DETECTOR_TOKEN
          ? { "X-Token": process.env.DETECTOR_TOKEN }
          : undefined,
        body,
        signal: AbortSignal.timeout(60_000),
      });
    } else {
      const apiUser = process.env.DETECTOR_USER;
      const apiSecret = process.env.DETECTOR_SECRET;
      if (!apiUser || !apiSecret) {
        throw new Error("DETECTOR_USER and DETECTOR_SECRET are required.");
      }

      body.append("media", upload, fileName);
      body.append("models", "genai");
      body.append("api_user", apiUser);
      body.append("api_secret", apiSecret);
      response = await fetch("https://api.sightengine.com/1.0/check.json", {
        method: "POST",
        body,
        signal: AbortSignal.timeout(30_000),
      });
    }

    if (!response.ok) {
      throw new Error(`Poster detector returned HTTP ${response.status}.`);
    }

    const result = await response.json() as {
      score?: number;
      metadata_flags?: string[];
      type?: { ai_generated?: number };
    };
    const score = driver === "service"
      ? Number(result.score ?? 0)
      : Number(result.type?.ai_generated ?? 0);
    if (!Number.isFinite(score) || score < 0 || score > 1) {
      throw new Error("Poster detector returned an invalid score.");
    }

    const flags = Array.isArray(result.metadata_flags)
      ? result.metadata_flags.filter((flag): flag is string => typeof flag === "string")
      : [];
    const threshold = Number(process.env.DETECTOR_THRESHOLD ?? 0.7);
    await query(
      `UPDATE karya
          SET ai_skor = $2, ai_jejak = $3, ai_status = 'selesai',
              perlu_cek_ai = $4, updated_at = CURRENT_TIMESTAMP
        WHERE id = $1`,
      [workId, score, flags.join(","), score >= threshold || flags.length > 0],
    );
  } catch (error) {
    console.error("Poster detector failed.", error);
    await query(
      `UPDATE karya
          SET ai_status = 'gagal', perlu_cek_ai = TRUE,
              updated_at = CURRENT_TIMESTAMP
        WHERE id = $1`,
      [workId],
    );
  }
}

export async function submitAction(data: FormData): Promise<void> {
  const intent = text(data, "intent");
  const requestedPath = text(data, "return_to");
  const path = /^\/(?!\/)[A-Za-z0-9_./-]*$/.test(requestedPath) ? requestedPath : "/";

  if (intent === "login") {
    const email = text(data, "email").toLowerCase();
    const password = text(data, "password");
    const next = text(data, "next");
    if (!email || !password) {
      fail("/masuk", "Email dan kata sandi wajib diisi.");
    }

    const [user] = await query<{
      id: number;
      password: string;
      role: string;
      aktif: boolean;
    }>(
      `SELECT id, password, role, aktif
         FROM users
        WHERE LOWER(email) = $1
        LIMIT 1`,
      [email],
    );
    if (!user || !user.aktif || !(await bcrypt.compare(password, user.password))) {
      fail(`/masuk${next ? `?next=${encodeURIComponent(next)}` : ""}`, "Email atau kata sandi salah.");
    }

    await createSession(user.id, true);
    await recordActivity(user.id, "login", "Masuk ke aplikasi.");
    const destination = user.role === "panitia" || user.role === "rw" ? "/panitia/dashboard" : "/beranda";
    redirect(next.startsWith("/") && !next.startsWith("//") ? next : destination);
  }

  if (intent === "register") {
    const name = text(data, "name");
    const email = text(data, "email").toLowerCase();
    const password = text(data, "password");
    const confirmation = text(data, "password_confirmation");
    const rtId = Number(text(data, "rt_id"));
    if (!name || name.length > 120 || !email || !email.includes("@")) {
      fail("/daftar-akun", "Nama dan alamat email yang valid wajib diisi.");
    }
    if (password.length < 8 || password !== confirmation) {
      fail("/daftar-akun", "Kata sandi minimal 8 karakter dan harus sama dengan konfirmasi.");
    }
    if (!Number.isSafeInteger(rtId) || rtId < 1) {
      fail("/daftar-akun", "Pilih RT yang aktif.");
    }

    let rt: { id: number; nama: string } | undefined;
    try {
      [rt] = await query<{ id: number; nama: string }>(
        "SELECT id, nama FROM rts WHERE id = $1 AND aktif = TRUE LIMIT 1",
        [rtId],
      );
    } catch (error) {
      if (!isConnectionReset(error)) {
        throw error;
      }

      console.error("Account registration failed because the database connection was reset.", error);
      fail("/daftar-akun", "Koneksi database terputus. Silakan coba beberapa saat lagi.");
    }
    if (!rt) {
      fail("/daftar-akun", "RT yang dipilih tidak tersedia.");
    }
    const passwordHash = await bcrypt.hash(password, Number(process.env.BCRYPT_ROUNDS ?? 12));
    let user: { id: number } | undefined;
    try {
      [user] = await query<{ id: number }>(
        `INSERT INTO users
           (name, email, password, role, rt_id, aktif, created_at, updated_at)
         VALUES ($1, $2, $3, 'peserta', $4, TRUE, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)
         RETURNING id`,
        [name, email, passwordHash, rt.id],
      );
    } catch (error) {
      if (!isDuplicateEmailError(error)) {
        throw error;
      }

      fail("/daftar-akun", "Email ini sudah terdaftar. Silakan masuk atau gunakan email lain.");
    }
    await recordActivity(user.id, "register", `Membuat akun peserta dari ${rt.nama}.`);
    await createSession(user.id);
    redirect("/beranda");
  }

  if (intent === "logout") {
    await destroySession();
    redirect("/");
  }

  if (intent === "notifications-read") {
    const user = await requireUser();
    await query(
      "UPDATE notifikasi SET dibaca = TRUE, updated_at = CURRENT_TIMESTAMP WHERE user_id = $1 AND dibaca = FALSE",
      [user.id],
    );
    redirect(hasPanitiaAccess(user) ? "/panitia/notifikasi" : "/notifikasi");
  }

  if (intent === "upload") {
    const user = await requireUser("peserta");
    const name = text(data, "nama_peserta");
    const title = text(data, "judul");
    const description = text(data, "deskripsi");
    const competitionId = text(data, "lomba_id") ? Number(text(data, "lomba_id")) : null;
    const poster = data.get("poster");
    if (!name || name.length > 120 || !title || title.length > 200 || !description || description.length > 2000) {
      fail("/karya/unggah", "Nama peserta, judul, dan deskripsi wajib diisi dengan batas karakter yang sesuai.");
    }
    if (!(poster instanceof File) || poster.size === 0 || poster.size > 10 * 1024 * 1024) {
      fail("/karya/unggah", "Pilih poster JPG, JPEG, atau PNG berukuran maksimal 10 MB.");
    }
    const posterBytes = new Uint8Array(await poster.arrayBuffer());
    if (!await validImage(poster, ["image/jpeg", "image/png"], posterBytes)) {
      fail("/karya/unggah", "Poster harus berformat JPG, JPEG, atau PNG.");
    }

    const competitions = await query<{ id: number }>(
      `SELECT l.id
         FROM lombas l
         LEFT JOIN lomba_rt lr ON lr.lomba_id = l.id
        WHERE l.status = 'aktif'
          AND l.batas_pendaftaran >= CURRENT_TIMESTAMP
          AND (l.cakupan = 'semua' OR lr.rt_id = $1)
          AND ($2::bigint IS NULL OR l.id = $2)
        LIMIT 1`,
      [user.rt_id, competitionId],
    );
    if (competitionId !== null && competitions.length === 0) {
      fail("/karya/unggah", "Lomba tidak tersedia untuk RT Anda.");
    }
    if (competitionId === null && await query(
      `SELECT 1 FROM lombas l
        LEFT JOIN lomba_rt lr ON lr.lomba_id = l.id
       WHERE l.status = 'aktif'
         AND l.batas_pendaftaran >= CURRENT_TIMESTAMP
         AND (l.cakupan = 'semua' OR lr.rt_id = $1)
       LIMIT 1`,
      [user.rt_id],
    ).then((rows) => rows.length > 0)) {
      fail("/karya/unggah", "Pilih lomba yang sedang tersedia untuk RT Anda.");
    }

    const [existing] = await query<{ id: number; status: string; file_poster: string }>(
      `SELECT id, status, file_poster
         FROM karya
        WHERE user_id = $1 AND (($2::bigint IS NULL AND lomba_id IS NULL) OR lomba_id = $2)
        LIMIT 1`,
      [user.id, competitionId],
    );
    if (existing && existing.status !== "menunggu") {
      fail("/karya/unggah", "Karya yang sudah ditinjau tidak dapat diubah.");
    }

    const key = await storeUpload(poster, "poster");
    let work: { id: number; oldKey: string | null };
    try {
      work = await transaction(async (client) => {
        if (existing) {
          const updated = (await client.query<{ id: number }>(
            `UPDATE karya
                SET lomba_id = $2, nama_peserta = $3, judul = $4, deskripsi = $5,
                    file_poster = $6, status = 'menunggu', catatan_panitia = NULL,
                    ai_skor = NULL, ai_jejak = '', ai_status = 'menunggu',
                    perlu_cek_ai = FALSE, is_kandidat = FALSE, peringkat = NULL,
                    diumumkan_pada = NULL, updated_at = CURRENT_TIMESTAMP
              WHERE id = $1
              RETURNING id`,
            [existing.id, competitionId, name, title, description, key],
          )).rows[0];
          if (!updated) {
            throw new Error("Karya gagal diperbarui.");
          }
          return { id: updated.id, oldKey: existing.file_poster };
        }

        const created = (await client.query<{ id: number }>(
          `INSERT INTO karya
             (user_id, lomba_id, nama_peserta, judul, deskripsi, file_poster,
              status, catatan_panitia, ai_skor, ai_jejak, ai_status,
              perlu_cek_ai, is_kandidat, peringkat, diumumkan_pada, created_at, updated_at)
           VALUES ($1, $2, $3, $4, $5, $6, 'menunggu', NULL, NULL, '', 'menunggu',
                   FALSE, FALSE, NULL, NULL, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)
           RETURNING id`,
          [user.id, competitionId, name, title, description, key],
        )).rows[0];
        if (!created) {
          throw new Error("Karya gagal disimpan.");
        }
        return { id: created.id, oldKey: null };
      });

    } catch (error) {
      try {
        await deleteUpload(key);
      } catch (cleanupError) {
        throw new AggregateError(
          [error, cleanupError],
          "Karya gagal disimpan dan berkas unggahan sementara gagal dibersihkan.",
        );
      }
      throw error;
    }
    await recordActivity(user.id, "upload_karya", "Mengunggah atau memperbarui karya.");
    if (work.oldKey && isManagedUploadPath(work.oldKey)) {
      await deleteUpload(work.oldKey);
    }
    await runDetector(work.id, poster.name, poster.type, posterBytes);
    redirect("/beranda?success=karya");
  }

  if (intent === "profile-update") {
    const user = await requireUser();
    const name = text(data, "name");
    const email = text(data, "email").toLowerCase();
    const photo = data.get("foto");
    if (!name || name.length > 120 || !email || !email.includes("@")) {
      fail(path, "Nama dan email yang valid wajib diisi.");
    }
    const [duplicate] = await query<{ id: number }>(
      "SELECT id FROM users WHERE LOWER(email) = $1 AND id <> $2 LIMIT 1",
      [email, user.id],
    );
    if (duplicate) {
      fail(path, "Alamat email sudah digunakan.");
    }

    let photoKey: string | null = null;
    if (photo instanceof File && photo.size > 0) {
      if (photo.size > 2 * 1024 * 1024 || !await validImage(photo, ["image/jpeg", "image/png", "image/webp"])) {
        fail(path, "Foto profil harus JPG, PNG, atau WEBP maksimal 2 MB.");
      }
      photoKey = await storeUpload(photo, "foto");
    }
    await query(
      `UPDATE users
          SET name = $2, email = $3,
              foto_profil = COALESCE($4, foto_profil),
              updated_at = CURRENT_TIMESTAMP
        WHERE id = $1`,
      [user.id, name, email, photoKey],
    );
    if (photoKey && user.foto_profil && isManagedUploadPath(user.foto_profil)) {
      await deleteUpload(user.foto_profil);
    }
    await recordActivity(user.id, "ubah_profil", "Memperbarui profil.");
    redirect(`${path}?success=profil`);
  }

  if (intent === "password-update") {
    const user = await requireUser();
    const oldPassword = text(data, "password_lama");
    const newPassword = text(data, "password_baru");
    const confirmation = text(data, "password_baru_confirmation");
    const [record] = await query<{ password: string }>(
      "SELECT password FROM users WHERE id = $1",
      [user.id],
    );
    if (!record || !(await bcrypt.compare(oldPassword, record.password))) {
      fail(path, "Kata sandi lama salah.");
    }
    if (newPassword.length < 8 || newPassword !== confirmation) {
      fail(path, "Kata sandi baru minimal 8 karakter dan konfirmasinya harus cocok.");
    }
    await query(
      "UPDATE users SET password = $2, updated_at = CURRENT_TIMESTAMP WHERE id = $1",
      [user.id, await bcrypt.hash(newPassword, Number(process.env.BCRYPT_ROUNDS ?? 12))],
    );
    await recordActivity(user.id, "ubah_profil", "Mengubah kata sandi.");
    redirect(`${path}?success=password`);
  }

  if (intent === "work-status") {
    const actor = await requirePanitia();
    const workId = Number(text(data, "work_id"));
    const status = text(data, "status");
    const note = text(data, "catatan_panitia");
    const allowed = ["menunggu", "ditinjau", "diverifikasi", "ditolak"];
    if (!Number.isSafeInteger(workId) || !allowed.includes(status) || note.length > 255) {
      fail(path, "Status atau catatan tidak valid.");
    }
    const [work] = await query<{ id: number; user_id: number; judul: string }>(
      "SELECT id, user_id, judul FROM karya WHERE id = $1",
      [workId],
    );
    if (!work) {
      fail(path, "Karya tidak ditemukan.");
    }
    await transaction(async (client) => {
      await client.query(
        `UPDATE karya
            SET status = $2::varchar, catatan_panitia = $3,
                is_kandidat = CASE WHEN $2::varchar = 'diverifikasi' THEN is_kandidat ELSE FALSE END,
                peringkat = CASE WHEN $2::varchar = 'diverifikasi' THEN peringkat ELSE NULL END,
                diumumkan_pada = CASE WHEN $2::varchar = 'diverifikasi' THEN diumumkan_pada ELSE NULL END,
                updated_at = CURRENT_TIMESTAMP
          WHERE id = $1`,
        [workId, status, note],
      );
      if (status === "diverifikasi" || status === "ditolak") {
        const message = status === "diverifikasi" ? "Karyamu telah diverifikasi." : "Karyamu ditolak.";
        await client.query(
          `INSERT INTO notifikasi (user_id, pesan, dibaca, created_at, updated_at)
           VALUES ($1, $2, FALSE, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)`,
          [work.user_id, note ? `${message} Catatan panitia: ${note}` : message],
        );
      }
      await client.query(
        `INSERT INTO riwayat (user_id, aksi, keterangan, created_at, updated_at)
         VALUES ($1, 'ubah_status', $2, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)`,
        [actor.id, `Mengubah status karya ${work.judul} menjadi ${status}.`],
      );
    });
    redirect(`/panitia/karya/${workId}?success=status`);
  }

  if (intent === "detector-retry") {
    const actor = await requirePanitia();
    const workId = Number(text(data, "work_id"));
    const [work] = await query<{ id: number; file_poster: string; ai_status: string; perlu_cek_ai: boolean }>(
      "SELECT id, file_poster, ai_status, perlu_cek_ai FROM karya WHERE id = $1 LIMIT 1",
      [workId],
    );
    if (!work || !work.perlu_cek_ai) {
      fail("/panitia/ai-detector", "Karya ini tidak memenuhi syarat untuk pemeriksaan ulang.");
    }
    let file: Awaited<ReturnType<typeof readUpload>>;
    try {
      file = await readUpload(work.file_poster);
    } catch (error) {
      if (!isMissingUploadError(error)) {
        throw error;
      }

      console.error("AI Detector retry could not find the poster in object storage.", {
        workId: work.id,
      });
      fail(
        "/panitia/ai-detector",
        `Poster tidak ditemukan di bucket Supabase aplikasi pada key "${work.file_poster}". Pastikan file berada di bucket dan path tersebut.`,
      );
    }

    await query(
      "UPDATE karya SET ai_status = 'menunggu', updated_at = CURRENT_TIMESTAMP WHERE id = $1",
      [work.id],
    );
    await recordActivity(actor.id, "cek_ai_ulang", `Mengulang AI Detector untuk karya ${work.id}.`);
    if (work.file_poster.toLowerCase().endsWith(".pdf") && (process.env.DETECTOR_DRIVER ?? "sightengine") === "sightengine") {
      await query(
        "UPDATE karya SET ai_status = 'dilewati', perlu_cek_ai = TRUE, updated_at = CURRENT_TIMESTAMP WHERE id = $1",
        [work.id],
      );
    } else {
      await runDetector(work.id, work.file_poster.split("/").pop() ?? "poster", file.contentType, file.body);
    }
    redirect("/panitia/ai-detector?success=detector");
  }

  if (intent === "candidate-toggle") {
    const actor = await requirePanitia();
    const workId = Number(text(data, "work_id"));
    try {
      await transaction(async (client) => {
        const work = (await client.query<{ id: number; judul: string; is_kandidat: boolean; peringkat: number | null; status: string }>(
          "SELECT id, judul, is_kandidat, peringkat, status FROM karya WHERE id = $1 FOR UPDATE",
          [workId],
        )).rows[0];
        if (!work || work.status !== "diverifikasi" || work.peringkat !== null) {
          throw new ActionValidationError("Karya ini tidak dapat diubah menjadi kandidat.");
        }
        if (!work.is_kandidat) {
          const countResult = (await client.query<{ count: number }>(
            "SELECT COUNT(*) AS count FROM karya WHERE is_kandidat = TRUE",
          )).rows[0];
          if (!countResult) {
            throw new Error("Gagal menghitung kandidat yang sudah dipilih.");
          }
          if (countResult.count >= 10) {
            throw new ActionValidationError("Kandidat maksimal 10 karya.");
          }
        }
        await client.query(
          "UPDATE karya SET is_kandidat = $2, updated_at = CURRENT_TIMESTAMP WHERE id = $1",
          [workId, !work.is_kandidat],
        );
        await client.query(
          `INSERT INTO riwayat (user_id, aksi, keterangan, created_at, updated_at)
           VALUES ($1, 'pilih_kandidat', $2, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)`,
          [actor.id, `${work.is_kandidat ? "Melepas" : "Memilih"} kandidat ${work.judul}.`],
        );
      });
    } catch (error) {
      if (error instanceof ActionValidationError) {
        fail("/panitia/kandidat", error.message);
      }
      throw error;
    }
    redirect("/panitia/kandidat?success=kandidat");
  }

  if (intent === "winners-save") {
    const actor = await requirePanitia();
    const ids = data.getAll("peringkat").map((id) => Number(id));
    if (ids.length !== 3 || new Set(ids).size !== 3 || ids.some((id) => !Number.isSafeInteger(id) || id < 1)) {
      fail("/panitia/pemenang", "Pilih tepat 3 karya yang berbeda.");
    }
    try {
      await transaction(async (client) => {
        const candidates = await client.query(
          `SELECT id FROM karya
            WHERE id = ANY($1::bigint[]) AND status = 'diverifikasi' AND is_kandidat = TRUE
            FOR UPDATE`,
          [ids],
        );
        if (candidates.rowCount !== 3) {
          throw new ActionValidationError("Semua pilihan harus berasal dari kandidat yang diverifikasi.");
        }
        await client.query(
          "UPDATE karya SET peringkat = NULL, diumumkan_pada = NULL WHERE peringkat IS NOT NULL",
        );
        for (const [rank, id] of ids.entries()) {
          await client.query(
            "UPDATE karya SET peringkat = $2, updated_at = CURRENT_TIMESTAMP WHERE id = $1",
            [id, rank + 1],
          );
        }
        await client.query(
          `INSERT INTO riwayat (user_id, aksi, keterangan, created_at, updated_at)
           VALUES ($1, 'pilih_pemenang', 'Memilih tiga pemenang.', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)`,
          [actor.id],
        );
      });
    } catch (error) {
      if (error instanceof ActionValidationError) {
        fail("/panitia/pemenang", error.message);
      }
      throw error;
    }
    redirect("/panitia/pemenang?success=pemenang");
  }

  if (intent === "winners-publish") {
    const actor = await requirePanitia();
    try {
      await transaction(async (client) => {
        const winners = await client.query<{ id: number; user_id: number; peringkat: number }>(
          `SELECT id, user_id, peringkat
             FROM karya
            WHERE status = 'diverifikasi' AND is_kandidat = TRUE AND peringkat IN (1, 2, 3)
            ORDER BY peringkat
            FOR UPDATE`,
        );
        if (winners.rowCount !== 3 || winners.rows.some((winner, index) => winner.peringkat !== index + 1)) {
          throw new ActionValidationError("Pilih tepat 3 pemenang dengan peringkat 1, 2, dan 3.");
        }
        for (const winner of winners.rows) {
          await client.query(
            "UPDATE karya SET diumumkan_pada = CURRENT_TIMESTAMP, updated_at = CURRENT_TIMESTAMP WHERE id = $1",
            [winner.id],
          );
          await client.query(
            `INSERT INTO notifikasi (user_id, pesan, dibaca, created_at, updated_at)
             VALUES ($1, $2, FALSE, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)`,
            [winner.user_id, `Selamat! Karyamu meraih peringkat ${winner.peringkat}.`],
          );
        }
        await client.query(
          `INSERT INTO pengumuman
             (judul, isi, kategori, disematkan, dipublikasi, penulis, created_at, updated_at)
           VALUES ('Pemenang KreasiWarga',
                   'Tiga pemenang lomba telah diumumkan. Lihat halaman Pemenang untuk detailnya.',
                   'hasil', FALSE, TRUE, 'Panitia', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)`,
        );
        await client.query(
          `INSERT INTO riwayat (user_id, aksi, keterangan, created_at, updated_at)
           VALUES ($1, 'publikasi_pemenang', 'Memublikasikan tiga pemenang.', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)`,
          [actor.id],
        );
      });
    } catch (error) {
      if (error instanceof ActionValidationError) {
        fail("/panitia/pemenang", error.message);
      }
      throw error;
    }
    redirect("/panitia/pemenang?success=publikasi");
  }

  if (intent === "announcement-save") {
    const actor = await requirePanitia();
    const id = text(data, "announcement_id");
    const title = text(data, "judul");
    const body = text(data, "isi");
    const category = text(data, "kategori");
    if (!title || title.length > 200 || !body || body.length > 4000 || !["umum", "jadwal", "hasil"].includes(category)) {
      fail(path, "Judul, isi, atau kategori pengumuman tidak valid.");
    }
    const published = data.get("dipublikasi") === "on";
    const pinned = data.get("disematkan") === "on";
    if (id) {
      await query(
        `UPDATE pengumuman
            SET judul = $2, isi = $3, kategori = $4, dipublikasi = $5,
                disematkan = $6, updated_at = CURRENT_TIMESTAMP
          WHERE id = $1`,
        [Number(id), title, body, category, published, pinned],
      );
    } else {
      await query(
        `INSERT INTO pengumuman
           (judul, isi, kategori, dipublikasi, disematkan, penulis, created_at, updated_at)
         VALUES ($1, $2, $3, $4, $5, 'Panitia', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)`,
        [title, body, category, published, pinned],
      );
    }
    await recordActivity(actor.id, id ? "ubah_pengumuman" : "tambah_pengumuman", `Menyimpan pengumuman ${title}.`);
    redirect("/panitia/pengumuman?success=pengumuman");
  }

  if (intent === "announcement-delete") {
    const actor = await requirePanitia();
    const id = Number(text(data, "announcement_id"));
    await query("DELETE FROM pengumuman WHERE id = $1", [id]);
    await recordActivity(actor.id, "hapus_pengumuman", `Menghapus pengumuman ${id}.`);
    redirect("/panitia/pengumuman?success=hapus");
  }

  if (intent === "staff-toggle") {
    const actor = await requirePanitia();
    if (actor.role !== "rw") {
      fail("/panitia/dashboard", "Hanya pengurus RW yang dapat mengelola akun panitia.");
    }
    const staffId = Number(text(data, "staff_id"));
    const [staff] = await query<{ id: number; name: string; aktif: boolean }>(
      "SELECT id, name, aktif FROM users WHERE id = $1 AND role = 'panitia' LIMIT 1",
      [staffId],
    );
    if (!staff) {
      fail("/panitia/kelola-panitia", "Akun panitia tidak ditemukan.");
    }
    await query(
      "UPDATE users SET aktif = $2, updated_at = CURRENT_TIMESTAMP WHERE id = $1",
      [staff.id, !staff.aktif],
    );
    await recordActivity(
      actor.id,
      "ubah_status_panitia",
      `${staff.aktif ? "Menonaktifkan" : "Mengaktifkan"} akun panitia ${staff.name}.`,
    );
    redirect("/panitia/kelola-panitia?success=profil");
  }

  if (intent === "staff-create" || intent === "staff-update") {
    const actor = await requirePanitia();
    if (actor.role !== "rw") {
      fail("/panitia/dashboard", "Hanya pengurus RW yang dapat mengelola akun panitia.");
    }
    const staffId = Number(text(data, "staff_id"));
    const name = text(data, "name");
    const email = text(data, "email").toLowerCase();
    const rtInput = text(data, "rt_id");
    const rtCode = text(data, "rt_baru_kode").toUpperCase();
    if (!name || name.length > 120 || !email || !email.includes("@")) {
      fail(path, "Nama dan email panitia tidak valid.");
    }
    if (rtInput !== "custom" && (!Number.isSafeInteger(Number(rtInput)) || Number(rtInput) < 1)) {
      fail(path, "Pilih RT penugasan yang aktif.");
    }
    const [duplicate] = await query<{ id: number }>(
      "SELECT id FROM users WHERE LOWER(email) = $1 AND id <> $2 LIMIT 1",
      [email, intent === "staff-update" ? staffId : 0],
    );
    if (duplicate) {
      fail(path, "Alamat email sudah digunakan.");
    }

    const password = text(data, "password");
    const passwordConfirmation = text(data, "password_confirmation");
    if (intent === "staff-create" && (password.length < 8 || password !== passwordConfirmation)) {
      fail(path, "Kata sandi minimal 8 karakter dan harus sama dengan konfirmasi.");
    }
    if (rtInput === "custom" && (!rtCode || rtCode.length > 20)) {
      fail(path, "Masukkan kode RT yang valid.");
    }

    await transaction(async (client) => {
      let rtId: number;
      if (rtInput === "custom") {
        const code = /^RT/i.test(rtCode) ? rtCode : `RT ${rtCode}`;
        const [createdRt] = (await client.query<{ id: number }>(
          `INSERT INTO rts (nama, kode, aktif, created_at, updated_at)
           VALUES ($1, $2, TRUE, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)
           RETURNING id`,
          [code, rtCode],
        )).rows;
        if (!createdRt) {
          throw new Error("RT baru gagal dibuat.");
        }
        rtId = createdRt.id;
      } else {
        const [selectedRt] = (await client.query<{ id: number }>(
          "SELECT id FROM rts WHERE id = $1 AND aktif = TRUE LIMIT 1",
          [Number(rtInput)],
        )).rows;
        if (!selectedRt) {
          throw new Error("RT penugasan tidak ditemukan atau tidak aktif.");
        }
        rtId = selectedRt.id;
      }

      if (intent === "staff-create") {
        const hash = await bcrypt.hash(password, Number(process.env.BCRYPT_ROUNDS ?? 12));
        await client.query(
          `INSERT INTO users
             (name, email, password, role, rt_id, aktif, created_at, updated_at)
           VALUES ($1, $2, $3, 'panitia', $4, TRUE, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)`,
          [name, email, hash, rtId],
        );
      } else {
        const result = await client.query(
          `UPDATE users
              SET name = $2, email = $3, rt_id = $4, updated_at = CURRENT_TIMESTAMP
            WHERE id = $1 AND role = 'panitia'`,
          [staffId, name, email, rtId],
        );
        if (result.rowCount !== 1) {
          throw new Error("Akun panitia tidak ditemukan.");
        }
      }
    });
    await recordActivity(
      actor.id,
      intent === "staff-create" ? "tambah_panitia" : "ubah_panitia",
      `${intent === "staff-create" ? "Menambahkan" : "Memperbarui"} akun panitia ${name}.`,
    );
    redirect("/panitia/kelola-panitia?success=profil");
  }

  if (intent === "competition-create" || intent === "competition-update" || intent === "competition-delete") {
    const actor = await requirePanitia();
    const competitionId = Number(text(data, "competition_id"));
    if (intent === "competition-delete") {
      const [competition] = await query<{ id: number; dibuat_oleh: number | null; gambar: string | null }>(
        "SELECT id, dibuat_oleh, gambar FROM lombas WHERE id = $1 LIMIT 1",
        [competitionId],
      );
      if (!competition || String(competition.dibuat_oleh) !== String(actor.id)) {
        fail("/panitia/lomba", "Anda hanya dapat menghapus lomba yang dibuat sendiri.");
      }
      const [work] = await query<{ id: number }>(
        "SELECT id FROM karya WHERE lomba_id = $1 LIMIT 1",
        [competitionId],
      );
      if (work) {
        fail("/panitia/lomba", "Lomba tidak dapat dihapus karena sudah memiliki karya peserta.");
      }
      await query("DELETE FROM lombas WHERE id = $1", [competitionId]);
      if (competition.gambar && isManagedUploadPath(competition.gambar)) {
        await deleteUpload(competition.gambar);
      }
      redirect("/panitia/lomba?success=hapus");
    }

    const name = text(data, "nama");
    const tagline = text(data, "tagline");
    const description = text(data, "deskripsi");
    const category = text(data, "kategori");
    const opens = text(data, "buka_pendaftaran");
    const closes = text(data, "batas_pendaftaran");
    const scope = text(data, "cakupan");
    const rtInput = text(data, "rt_id");
    const status = text(data, "status");
    const terms = text(data, "ketentuan_text").split(/\r?\n/).map((item) => item.trim()).filter(Boolean);
    const cover = data.get("gambar");
    const validDate = (input: string) => !input || !Number.isNaN(Date.parse(input));
    if (!name || name.length > 200 || !closes || !validDate(opens) || !validDate(closes) ||
        (opens && Date.parse(closes) < Date.parse(opens)) ||
        !["semua", "rt"].includes(scope) || !["aktif", "draft", "selesai"].includes(status)) {
      fail(path, "Data lomba atau jadwal pendaftaran tidak valid.");
    }
    if (scope === "rt" && !Number.isSafeInteger(Number(rtInput))) {
      fail(path, "Pilih RT aktif untuk cakupan lomba.");
    }
    if (actor.role !== "rw" && scope === "rt" && Number(rtInput) !== actor.rt_id) {
      fail(path, "Panitia hanya dapat membuat lomba untuk RT penugasannya.");
    }
    let coverKey: string | null = null;
    if (cover instanceof File && cover.size > 0) {
      if (cover.size > 5 * 1024 * 1024 || !await validImage(cover, ["image/jpeg", "image/png", "image/webp"])) {
        fail(path, "Sampul lomba harus JPG, PNG, atau WEBP maksimal 5 MB.");
      }
      coverKey = await storeUpload(cover, "cover");
    }

    let oldCover: string | null = null;
    try {
      await transaction(async (client) => {
        let id = competitionId;
        if (intent === "competition-create") {
          const slugBase = name.toLowerCase().normalize("NFKD")
            .replace(/[\u0300-\u036f]/g, "")
            .replace(/[^a-z0-9]+/g, "-")
            .replace(/^-|-$/g, "");
          const [created] = (await client.query<{ id: number }>(
            `INSERT INTO lombas
               (slug, nama, tagline, deskripsi, kategori, gambar,
                buka_pendaftaran, batas_pendaftaran, cakupan, ketentuan,
                status, dibuat_oleh, created_at, updated_at)
             VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10,
                     $11, $12, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)
             RETURNING id`,
            [
              `${slugBase}-${randomBytes(3).toString("hex")}`,
              name,
              tagline || null,
              description || null,
              category || null,
              coverKey,
              opens || null,
              closes,
              scope,
              JSON.stringify(terms),
              status,
              actor.id,
            ],
          )).rows;
          if (!created) throw new Error("Lomba gagal dibuat.");
          id = created.id;
        } else {
          const [existing] = (await client.query<{ id: number; dibuat_oleh: number | null; gambar: string | null }>(
            "SELECT id, dibuat_oleh, gambar FROM lombas WHERE id = $1 FOR UPDATE",
            [competitionId],
          )).rows;
          if (!existing || String(existing.dibuat_oleh) !== String(actor.id)) {
            throw new Error("Anda hanya dapat mengubah lomba yang dibuat sendiri.");
          }
          oldCover = existing.gambar;
          await client.query(
            `UPDATE lombas
                SET nama = $2, tagline = $3, deskripsi = $4, kategori = $5,
                    gambar = COALESCE($6, gambar), buka_pendaftaran = $7,
                    batas_pendaftaran = $8, cakupan = $9, ketentuan = $10,
                    status = $11, updated_at = CURRENT_TIMESTAMP
              WHERE id = $1`,
            [
              id,
              name,
              tagline || null,
              description || null,
              category || null,
              coverKey,
              opens || null,
              closes,
              scope,
              JSON.stringify(terms),
              status,
            ],
          );
        }
        await client.query("DELETE FROM lomba_rt WHERE lomba_id = $1", [id]);
        if (scope === "rt") {
          const rt = (await client.query<{ id: number }>(
            "SELECT id FROM rts WHERE id = $1 AND aktif = TRUE",
            [Number(rtInput)],
          )).rows[0];
          if (!rt) throw new Error("RT lomba tidak aktif atau tidak ditemukan.");
          await client.query(
            `INSERT INTO lomba_rt (lomba_id, rt_id, created_at, updated_at)
             VALUES ($1, $2, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)`,
            [id, rt.id],
          );
        }
      });
    } catch (error) {
      if (coverKey) {
        await deleteUpload(coverKey);
      }
      throw error;
    }
    if (coverKey && oldCover && isManagedUploadPath(oldCover)) {
      await deleteUpload(oldCover);
    }
    await recordActivity(actor.id, intent === "competition-create" ? "tambah_lomba" : "ubah_lomba", `${name}.`);
    redirect("/panitia/lomba?success=lomba");
  }

  fail(path, "Aksi tidak dikenali.");
}
