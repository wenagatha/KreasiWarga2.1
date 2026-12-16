import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { currentUser, hasPanitiaAccess, requireUser, type AppUser } from "@/lib/auth";
import { submitAction } from "@/lib/actions";
import { query } from "@/lib/db";
import { mediaUrl } from "@/lib/storage";
import { createNotification, recordActivity } from "@/lib/activity";

export const dynamic = "force-dynamic";

type SearchParams = Record<string, string | string[] | undefined>;
type Work = {
  id: number;
  user_id: number;
  nama_peserta: string;
  judul: string;
  deskripsi: string;
  file_poster: string;
  status: string;
  catatan_panitia: string | null;
  ai_skor: number | null;
  ai_status: string;
  perlu_cek_ai: boolean;
  is_kandidat: boolean;
  peringkat: number | null;
  diumumkan_pada: Date | null;
  created_at: Date;
  participant_name?: string;
  participant_email?: string;
};
type Announcement = {
  id: number;
  judul: string;
  isi: string;
  kategori: string;
  disematkan: boolean;
  dipublikasi: boolean;
  penulis: string;
  created_at: Date;
};
type Competition = {
  id: number | null;
  slug: string;
  nama: string;
  tagline: string | null;
  deskripsi: string | null;
  kategori: string | null;
  gambar: string | null;
  buka_pendaftaran?: Date | null;
  batas_pendaftaran: Date;
  cakupan: string;
  status: string;
  peserta?: number;
};

const fallbackCompetitions: Competition[] = [
  {
    id: null,
    slug: "lingkunganku-bersih-wargaku-sehat",
    nama: "Lingkunganku Bersih, Wargaku Sehat",
    tagline: "Ajak tetangga peduli kebersihan lewat poster yang mudah diingat.",
    deskripsi: "Rancang poster yang mengajak warga menjaga kebersihan lingkungan: buang sampah pada tempatnya, kerja bakti rutin, dan merawat selokan.",
    kategori: "Poster digital",
    gambar: "images/kreasiwarga/poster-1.jpg",
    batas_pendaftaran: new Date("2026-12-20T23:59:00+07:00"),
    cakupan: "semua",
    status: "aktif",
    peserta: 0,
  },
  {
    id: null,
    slug: "semangat-gotong-royong-rw-05",
    nama: "Semangat Gotong Royong RW 05",
    tagline: "Rayakan kebersihan warga dalam satu karya visual yang hangat.",
    deskripsi: "Rancang poster yang mengajak warga RW 05 berpartisipasi dalam gotong royong, menjaga kebersihan, dan membangun lingkungan yang nyaman untuk semua.",
    kategori: "Poster cetak",
    gambar: "images/kreasiwarga/poster-2.jpg",
    buka_pendaftaran: null,
    batas_pendaftaran: new Date("2026-12-28T23:59:00+07:00"),
    cakupan: "semua",
    status: "aktif",
    peserta: 0,
  },
  {
    id: null,
    slug: "pesta-rakyat-hari-jadi-kampung",
    nama: "Pesta Rakyat & Hari Jadi Kampung",
    tagline: "Rancang poster acara tahunan untuk dipasang di seluruh kampung.",
    deskripsi: "Rancang poster acara tahunan yang menampilkan semangat kebersamaan warga, suasana perayaan, serta ajakan untuk hadir dan berpartisipasi.",
    kategori: "Poster digital",
    gambar: "images/kreasiwarga/poster-3.jpg",
    buka_pendaftaran: new Date("2027-01-05T00:00:00+07:00"),
    batas_pendaftaran: new Date("2027-01-20T23:59:00+07:00"),
    cakupan: "semua",
    status: "aktif",
    peserta: 0,
  },
];

function value(params: SearchParams, key: string): string {
  const found = params[key];
  return Array.isArray(found) ? found[0] ?? "" : found ?? "";
}

function currentPage(params: SearchParams): number {
  const parsed = Number(value(params, "page"));
  return Number.isSafeInteger(parsed) && parsed > 0 ? parsed : 1;
}

function Pagination({
  path,
  page,
  hasNext,
  filters = {},
}: {
  path: string;
  page: number;
  hasNext: boolean;
  filters?: Record<string, string>;
}) {
  const linkFor = (number: number) => {
    const search = new URLSearchParams({ ...filters, page: String(number) });
    return `${path}?${search.toString()}`;
  };
  if (page === 1 && !hasNext) {
    return null;
  }
  return (
    <nav className="kw-inline" aria-label="Navigasi halaman">
      {page > 1 ? <Link className="kw-button secondary" href={linkFor(page - 1)}>Sebelumnya</Link> : null}
      {hasNext ? <Link className="kw-button secondary" href={linkFor(page + 1)}>Berikutnya</Link> : null}
    </nav>
  );
}

function dateLabel(date: Date | string | null | undefined): string {
  if (!date) {
    return "Belum ditentukan";
  }
  return new Intl.DateTimeFormat("id-ID", {
    dateStyle: "long",
    timeZone: "Asia/Jakarta",
  }).format(dateInstant(date));
}

function dateInstant(value: Date | string): Date {
  if (value instanceof Date) {
    return value;
  }
  const normalized = value.trim().replace(" ", "T");
  return new Date(/[zZ]|[+-]\d{2}(?::?\d{2})?$/.test(normalized)
    ? normalized
    : `${normalized}+07:00`);
}

function dateTimeLocalValue(value: Date | string | null | undefined): string {
  if (!value) {
    return "";
  }
  if (typeof value === "string" && !/[zZ]|[+-]\d{2}(?::?\d{2})?$/.test(value)) {
    return value.replace(" ", "T").slice(0, 16);
  }

  const parts = new Intl.DateTimeFormat("sv-SE", {
    timeZone: "Asia/Jakarta",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).formatToParts(dateInstant(value));
  const part = (type: string) => parts.find((item) => item.type === type)?.value ?? "";
  return `${part("year")}-${part("month")}-${part("day")}T${part("hour")}:${part("minute")}`;
}

function competitionStatus(competition: Competition): {
  label: string;
  opens: boolean;
} {
  const opensAt = competition.buka_pendaftaran
    ? dateInstant(competition.buka_pendaftaran)
    : null;
  const closesAt = dateInstant(competition.batas_pendaftaran);
  if (opensAt && Date.now() < opensAt.getTime()) {
    return { label: `Segera dibuka · Buka ${dateLabel(opensAt)}`, opens: false };
  }
  if (Date.now() <= closesAt.getTime()) {
    return { label: `Pendaftaran dibuka · Tutup ${dateLabel(closesAt)}`, opens: true };
  }
  return { label: `Pendaftaran ditutup · ${dateLabel(closesAt)}`, opens: false };
}

function Flash({ params }: { params: SearchParams }) {
  const error = value(params, "error");
  const success = value(params, "success");
  if (error) {
    return <p className="kw-alert" role="alert">{error}</p>;
  }
  if (success) {
    const messages: Record<string, string> = {
      karya: "Karya berhasil dikirim.",
      profil: "Profil berhasil diperbarui.",
      password: "Kata sandi berhasil diperbarui.",
      status: "Status karya berhasil diperbarui.",
      kandidat: "Pilihan kandidat diperbarui.",
      pemenang: "Pemenang berhasil dipilih.",
      publikasi: "Pemenang berhasil dipublikasikan.",
      pengumuman: "Pengumuman berhasil disimpan.",
      hapus: "Pengumuman berhasil dihapus.",
    };
    return <p className="kw-alert success" role="status">{messages[success] ?? "Perubahan berhasil disimpan."}</p>;
  }
  return null;
}

function FormField({
  label,
  name,
  type = "text",
  required = false,
  defaultValue,
}: {
  label: string;
  name: string;
  type?: string;
  required?: boolean;
  defaultValue?: string;
}) {
  return (
    <label>
      {label}
      <input name={name} type={type} required={required} defaultValue={defaultValue} />
    </label>
  );
}

function FormTextArea({
  label,
  name,
  required = false,
  defaultValue,
}: {
  label: string;
  name: string;
  required?: boolean;
  defaultValue?: string;
}) {
  return (
    <label>
      {label}
      <textarea name={name} required={required} defaultValue={defaultValue} />
    </label>
  );
}

function ActionForm({
  intent,
  children,
  returnTo,
  className = "kw-form",
}: {
  intent: string;
  children: React.ReactNode;
  returnTo?: string;
  className?: string;
}) {
  return (
    <form action={submitAction} className={className}>
      <input type="hidden" name="intent" value={intent} />
      {returnTo ? <input type="hidden" name="return_to" value={returnTo} /> : null}
      {children}
    </form>
  );
}

async function publicHeader(user: AppUser | null) {
  const unread = user
    ? await query<{ count: string }>(
        "SELECT COUNT(*) AS count FROM notifikasi WHERE user_id = $1 AND dibaca = FALSE",
        [user.id],
      )
    : [];
  const dashboardUrl = user
    ? hasPanitiaAccess(user)
      ? "/panitia/dashboard"
      : "/beranda"
    : "/masuk";

  return (
    <header className="pnav landing-pnav">
      <div className="wrap">
        <Link className="landing-brand" href="/">KreasiWarga</Link>
        <nav className="kw-inline" aria-label="Navigasi utama">
          <Link href="/">Beranda</Link>
          <Link href="/galeri">Galeri Karya</Link>
          <Link href="/pengumuman">Pengumuman</Link>
          <Link href="/pemenang">Pemenang</Link>
        </nav>
        <div className="kw-inline">
          {user ? (
            <>
              <Link href={hasPanitiaAccess(user) ? "/panitia/notifikasi" : "/notifikasi"}>
                Notifikasi{Number(unread[0]?.count ?? 0) ? ` (${unread[0].count})` : ""}
              </Link>
              <Link href={dashboardUrl}>Dashboard</Link>
              <ActionForm intent="logout" className="kw-inline">
                <button className="kw-button secondary" type="submit">Keluar</button>
              </ActionForm>
            </>
          ) : (
            <>
              <Link href="/masuk">Masuk</Link>
              <Link className="kw-button" href="/daftar-akun">Daftar</Link>
            </>
          )}
        </div>
      </div>
    </header>
  );
}

async function shell(
  children: React.ReactNode,
  params: SearchParams,
  user: AppUser | null,
) {
  return (
    <>
      {await publicHeader(user)}
      <Flash params={params} />
      <main className="kw-content">{children}</main>
      <footer className="kw-footer">
        Platform kreativitas warga untuk perlombaan dan karya digital tingkat RT/RW.
      </footer>
    </>
  );
}

async function getCompetitions(rtId?: number | null): Promise<Competition[]> {
  return query<Competition>(
    `SELECT l.id, l.slug, l.nama, l.tagline, l.deskripsi, l.kategori,
            l.gambar, l.buka_pendaftaran, l.batas_pendaftaran, l.cakupan, l.status,
            COUNT(k.id)::int AS peserta
       FROM lombas l
       LEFT JOIN lomba_rt lr ON lr.lomba_id = l.id
       LEFT JOIN karya k ON k.lomba_id = l.id
      WHERE l.status = 'aktif'
        AND l.batas_pendaftaran >= CURRENT_TIMESTAMP
        AND ($1::bigint IS NULL OR l.cakupan = 'semua' OR lr.rt_id = $1)
      GROUP BY l.id
      ORDER BY l.batas_pendaftaran
      LIMIT 3`,
    [rtId ?? null],
  );
}

async function workCard(work: Work) {
  return (
    <article className="kw-card kw-stack" key={work.id}>
      <Link href={`/galeri/${work.id}`}>
        <img className="kw-poster" src={mediaUrl(work.file_poster) ?? ""} alt={`Poster ${work.judul}`} />
      </Link>
      <div>
        <p className="kw-muted">{work.participant_name ?? work.nama_peserta} · {work.status}</p>
        <h3><Link href={`/galeri/${work.id}`}>{work.judul}</Link></h3>
        <p>{work.deskripsi}</p>
      </div>
    </article>
  );
}

async function workList(rows: Work[]) {
  if (!rows.length) {
    return <div className="kw-card"><p>Belum ada karya untuk ditampilkan.</p></div>;
  }
  return <div className="kw-grid">{await Promise.all(rows.map(workCard))}</div>;
}

async function landing(user: AppUser | null) {
  const [stats, competitions, works, announcements] = await Promise.all([
    query<{ participants: string; works: string }>(
      `SELECT
         (SELECT COUNT(*) FROM users WHERE role = 'peserta') AS participants,
         (SELECT COUNT(*) FROM karya) AS works`,
    ),
    getCompetitions(),
    query<Work>(
      `SELECT k.*, u.name AS participant_name
         FROM karya k JOIN users u ON u.id = k.user_id
        WHERE k.status = 'diverifikasi'
        ORDER BY k.created_at DESC LIMIT 3`,
    ),
    query<Announcement>(
      `SELECT * FROM pengumuman
        WHERE dipublikasi = TRUE
        ORDER BY disematkan DESC, created_at DESC LIMIT 3`,
    ),
  ]);
  const stat = stats[0];
  const displayedCompetitions = competitions.length ? competitions : fallbackCompetitions;
  return (
    <div className="kw-stack">
      <section className="kw-card">
        <p className="kw-muted">Lomba kreatif tingkat RT/RW</p>
        <h1>Karya warga, dipajang bersama.</h1>
        <p>Platform kreativitas warga untuk lomba, pengumpulan karya digital, dan penilaian lingkungan RT/RW.</p>
        <div className="kw-inline">
          <Link className="kw-button" href={user ? "/karya/unggah" : "/daftar-akun"}>Ikut lomba</Link>
          <Link className="kw-button secondary" href="/galeri">Lihat galeri karya</Link>
        </div>
        <div className="kw-grid">
          <p><strong>{Number(stat?.participants ?? 0).toLocaleString("id-ID")}</strong><br />Total peserta</p>
          <p><strong>{Number(stat?.works ?? 0).toLocaleString("id-ID")}</strong><br />Karya terkumpul</p>
          <p><strong>{displayedCompetitions.length}</strong><br />Lomba aktif</p>
        </div>
      </section>
      <section>
        <h2>Kompetisi pilihan</h2>
        <div className="kw-grid">
          {displayedCompetitions.length ? displayedCompetitions.map((competition) => (
            <article className="kw-card" key={competition.slug}>
              {competition.gambar ? <img className="kw-poster" src={mediaUrl(competition.gambar) ?? ""} alt={`Sampul ${competition.nama}`} /> : null}
              <p className="kw-muted">{competition.kategori ?? "Poster digital"}</p>
              <h3>{competition.nama}</h3>
              <p>{competition.deskripsi}</p>
              <p>{competitionStatus(competition).label}</p>
              {competitionStatus(competition).opens
                ? <Link className="kw-button" href={user ? `/lomba/${competition.slug}/daftar` : "/daftar-akun"}>Lihat lomba</Link>
                : null}
            </article>
          )) : <p className="kw-card">Belum ada lomba yang sedang dibuka.</p>}
        </div>
      </section>
      <section>
        <div className="kw-inline"><h2>Karya warga</h2><Link href="/galeri">Lihat semua</Link></div>
        {await workList(works)}
      </section>
      <section className="kw-card">
        <h2>Pengumuman terbaru</h2>
        {announcements.length ? announcements.map((item) => (
          <article key={item.id}>
            <h3>{item.judul}</h3>
            <p>{item.isi}</p>
          </article>
        )) : <p>Belum ada pengumuman.</p>}
        <Link href="/pengumuman">Semua pengumuman</Link>
      </section>
    </div>
  );
}

async function renderPage(segments: string[], params: SearchParams, user: AppUser | null) {
  const route = `/${segments.join("/")}`;

  if (route === "/") {
    return landing(user);
  }

  if (route === "/masuk") {
    if (user) redirect(hasPanitiaAccess(user) ? "/panitia/dashboard" : "/beranda");
    const next = value(params, "next");
    return (
      <section className="kw-card">
        <h1>Masuk</h1>
        <ActionForm intent="login">
          <input type="hidden" name="next" value={next} />
          <FormField label="Email" name="email" type="email" required />
          <FormField label="Kata sandi" name="password" type="password" required />
          <button className="kw-button" type="submit">Masuk</button>
        </ActionForm>
        <p>Belum punya akun? <Link href="/daftar-akun">Daftar akun</Link></p>
      </section>
    );
  }

  if (route === "/daftar-akun") {
    if (user) redirect(hasPanitiaAccess(user) ? "/panitia/dashboard" : "/beranda");
    const rts = await query<{ id: number; nama: string }>(
      "SELECT id, nama FROM rts WHERE aktif = TRUE ORDER BY nama",
    );
    return (
      <section className="kw-card">
        <h1>Daftar akun peserta</h1>
        <ActionForm intent="register">
          <FormField label="Nama lengkap" name="name" required />
          <FormField label="Email" name="email" type="email" required />
          <label>RT
            <select name="rt_id" required defaultValue="">
              <option value="" disabled>Pilih RT</option>
              {rts.map((rt) => <option value={rt.id} key={rt.id}>{rt.nama}</option>)}
            </select>
          </label>
          <FormField label="Kata sandi" name="password" type="password" required />
          <FormField label="Ulangi kata sandi" name="password_confirmation" type="password" required />
          <button className="kw-button" type="submit">Buat akun</button>
        </ActionForm>
      </section>
    );
  }

  if (route === "/galeri") {
    const page = currentPage(params);
    const works = await query<Work>(
      `SELECT k.*, u.name AS participant_name
         FROM karya k JOIN users u ON u.id = k.user_id
        WHERE k.status = 'diverifikasi'
        ORDER BY k.created_at DESC
        LIMIT 13 OFFSET $1`,
      [(page - 1) * 12],
    );
    const hasNext = works.length > 12;
    return <section className="kw-stack"><h1>Galeri karya warga</h1>{await workList(works.slice(0, 12))}<Pagination path="/galeri" page={page} hasNext={hasNext} /></section>;
  }

  if (segments[0] === "galeri" && segments.length === 2) {
    const [work] = await query<Work>(
      `SELECT k.*, u.name AS participant_name
         FROM karya k JOIN users u ON u.id = k.user_id
        WHERE k.id = $1 AND k.status = 'diverifikasi' LIMIT 1`,
      [Number(segments[1])],
    );
    if (!work) notFound();
    return (
      <article className="kw-card kw-stack">
        <h1>{work.judul}</h1>
        <p>{work.participant_name}</p>
        <img className="kw-poster" src={`/karya/${work.id}/poster`} alt={`Poster ${work.judul}`} />
        <p>{work.deskripsi}</p>
      </article>
    );
  }

  if (route === "/pemenang") {
    const winners = await query<Work>(
      `SELECT k.*, u.name AS participant_name
         FROM karya k JOIN users u ON u.id = k.user_id
        WHERE k.peringkat IS NOT NULL AND k.diumumkan_pada IS NOT NULL
        ORDER BY k.peringkat`,
    );
    return (
      <section className="kw-stack">
        <h1>Pemenang</h1>
        {winners.length ? winners.map((winner) => (
          <article className="kw-card" key={winner.id}>
            <p>Peringkat {winner.peringkat}</p><h2>{winner.judul}</h2><p>{winner.participant_name}</p>
            <Link href={`/galeri/${winner.id}`}>Lihat karya</Link>
          </article>
        )) : <div className="kw-card">Belum ada pemenang yang diumumkan.</div>}
      </section>
    );
  }

  if (route === "/pengumuman") {
    const page = currentPage(params);
    const category = value(params, "kategori");
    const allowed = ["umum", "jadwal", "hasil"];
    const selected = allowed.includes(category) ? category : "";
    const announcements = await query<Announcement>(
      `SELECT * FROM pengumuman
        WHERE dipublikasi = TRUE AND ($1::text = '' OR kategori = $1)
        ORDER BY disematkan DESC, created_at DESC
        LIMIT 11 OFFSET $2`,
      [selected, (page - 1) * 10],
    );
    const hasNext = announcements.length > 10;
    return (
      <section className="kw-stack">
        <h1>Pengumuman</h1>
        <div className="kw-inline">
          <Link href="/pengumuman">Semua</Link>
          {allowed.map((item) => <Link href={`/pengumuman?kategori=${item}`} key={item}>{item}</Link>)}
        </div>
        {announcements.length ? announcements.slice(0, 10).map((item) => (
          <article className="kw-card" key={item.id}>
            <p className="kw-muted">{item.kategori} · {dateLabel(item.created_at)}</p>
            <h2>{item.judul}</h2><p>{item.isi}</p>
          </article>
        )) : <div className="kw-card">Belum ada pengumuman.</div>}
        <Pagination path="/pengumuman" page={page} hasNext={hasNext} filters={selected ? { kategori: selected } : {}} />
      </section>
    );
  }

  if (route === "/beranda" || route === "/karya/unggah" || route === "/notifikasi" || route === "/riwayat" || route === "/profil" ||
      (segments[0] === "lomba" && segments[2] === "daftar")) {
    const participant = await requireUser("peserta", route);
    if (route === "/beranda") {
      const [works, notifications, history, announcements, competitions] = await Promise.all([
        query<Work>("SELECT * FROM karya WHERE user_id = $1 ORDER BY created_at DESC LIMIT 5", [participant.id]),
        query<{ id: number; pesan: string; dibaca: boolean; created_at: Date }>(
          "SELECT * FROM notifikasi WHERE user_id = $1 ORDER BY created_at DESC LIMIT 4",
          [participant.id],
        ),
        query<{ id: number; aksi: string; keterangan: string; created_at: Date }>(
          "SELECT * FROM riwayat WHERE user_id = $1 ORDER BY created_at DESC LIMIT 5",
          [participant.id],
        ),
        query<Announcement>(
          "SELECT * FROM pengumuman WHERE dipublikasi = TRUE ORDER BY disematkan DESC, created_at DESC LIMIT 3",
        ),
        getCompetitions(participant.rt_id),
      ]);
      return (
        <section className="kw-stack">
          <h1>Beranda peserta</h1><p>Halo, {participant.name}</p>
          <div className="kw-inline"><Link className="kw-button" href="/karya/unggah">Unggah karya</Link><Link href="/profil">Profil</Link></div>
          <h2>Lomba tersedia</h2>
          <div className="kw-grid">{(competitions.length ? competitions : [fallbackCompetitions[0]]).map((item) => <article className="kw-card" key={item.slug}><h3>{item.nama}</h3><p>Batas: {dateLabel(item.batas_pendaftaran)}</p><Link href={`/lomba/${item.slug}/daftar`}>Daftar dan kirim karya</Link></article>)}</div>
          <h2>Karya saya</h2>
          {works.map((work) => <article className="kw-card" key={work.id}><h3>{work.judul}</h3><p>Status: {work.status}</p><p>{work.catatan_panitia}</p></article>)}
          <h2>Notifikasi terbaru</h2>
          {notifications.map((item) => <article className="kw-card" key={item.id}><p>{item.pesan}</p><small>{dateLabel(item.created_at)}</small></article>)}
          {notifications.some((item) => !item.dibaca) ? <ActionForm intent="notifications-read"><button className="kw-button secondary" type="submit">Tandai semua dibaca</button></ActionForm> : null}
          <h2>Aktivitas terbaru</h2>
          {history.map((item) => <p key={item.id}>{item.aksi}: {item.keterangan}</p>)}
          <h2>Pengumuman</h2>
          {announcements.map((item) => <article className="kw-card" key={item.id}><h3>{item.judul}</h3><p>{item.isi}</p></article>)}
        </section>
      );
    }

    if (route === "/karya/unggah" || (segments[0] === "lomba" && segments[2] === "daftar")) {
      const slug = segments[0] === "lomba" ? segments[1] : "";
      const availableCompetitions = await getCompetitions(participant.rt_id);
      let competition: Competition | undefined;
      if (slug) {
        const [storedCompetition] = await query<Competition>(
            `SELECT l.id, l.slug, l.nama, l.tagline, l.deskripsi, l.kategori, l.gambar,
                    l.batas_pendaftaran, l.cakupan, l.status
               FROM lombas l LEFT JOIN lomba_rt lr ON lr.lomba_id = l.id
              WHERE l.slug = $1 AND l.status = 'aktif'
                AND l.batas_pendaftaran >= CURRENT_TIMESTAMP
                AND (l.cakupan = 'semua' OR lr.rt_id = $2)
              LIMIT 1`,
            [slug, participant.rt_id],
          );
        competition = storedCompetition ?? fallbackCompetitions.find((item) => item.slug === slug);
      } else {
        competition = availableCompetitions[0] ?? fallbackCompetitions[0];
      }
      if (slug && !competition) notFound();
      const [work] = await query<Work>(
        `SELECT * FROM karya
          WHERE user_id = $1 AND (($2::bigint IS NULL AND lomba_id IS NULL) OR lomba_id = $2)
          LIMIT 1`,
        [participant.id, competition?.id ?? null],
      );
      return (
        <section className="kw-card">
          <h1>Form Pendaftaran</h1>
          {competition ? <p>{competition.nama} · batas {dateLabel(competition.batas_pendaftaran)}</p> : null}
          {work && work.status !== "menunggu" ? <p>Karya sedang ditinjau dan tidak dapat diubah.</p> : (
            <ActionForm intent="upload" returnTo="/karya/unggah">
              {competition?.id ? <input type="hidden" name="lomba_id" value={competition.id} /> : availableCompetitions.length ? (
                <label>Pilih lomba
                  <select name="lomba_id" required>
                    <option value="">Pilih lomba</option>
                    {availableCompetitions.map((item) => <option key={item.id} value={item.id ?? ""}>{item.nama}</option>)}
                  </select>
                </label>
              ) : null}
              <FormField label="Nama peserta" name="nama_peserta" required defaultValue={work?.nama_peserta} />
              <FormField label="Judul karya" name="judul" required defaultValue={work?.judul} />
              <FormTextArea label="Deskripsi" name="deskripsi" required defaultValue={work?.deskripsi} />
              <label>Poster (JPG, JPEG, PNG; maksimal 10 MB)<input name="poster" type="file" accept=".jpg,.jpeg,.png,image/jpeg,image/png" required={!work} /></label>
              <button className="kw-button" type="submit">Kirim karya</button>
            </ActionForm>
          )}
        </section>
      );
    }

    if (route === "/notifikasi") {
      const page = currentPage(params);
      const notifications = await query<{ id: number; pesan: string; dibaca: boolean; created_at: Date }>(
        "SELECT * FROM notifikasi WHERE user_id = $1 ORDER BY created_at DESC LIMIT 11 OFFSET $2",
        [participant.id, (page - 1) * 10],
      );
      return <section className="kw-stack"><h1>Notifikasi</h1>{notifications.slice(0, 10).map((item) => <article className="kw-card" key={item.id}><p>{item.pesan}</p><small>{dateLabel(item.created_at)} · {item.dibaca ? "Dibaca" : "Belum dibaca"}</small></article>)}{notifications.slice(0, 10).some((item) => !item.dibaca) ? <ActionForm intent="notifications-read"><button className="kw-button" type="submit">Tandai semua dibaca</button></ActionForm> : null}<Pagination path="/notifikasi" page={page} hasNext={notifications.length > 10} /></section>;
    }

    if (route === "/riwayat") {
      const page = currentPage(params);
      const history = await query<{ id: number; aksi: string; keterangan: string; created_at: Date }>(
        "SELECT * FROM riwayat WHERE user_id = $1 ORDER BY created_at DESC LIMIT 11 OFFSET $2",
        [participant.id, (page - 1) * 10],
      );
      return <section className="kw-stack"><h1>Riwayat aktivitas</h1>{history.slice(0, 10).map((item) => <article className="kw-card" key={item.id}><strong>{item.aksi}</strong><p>{item.keterangan}</p><small>{dateLabel(item.created_at)}</small></article>)}<Pagination path="/riwayat" page={page} hasNext={history.length > 10} /></section>;
    }

    return (
      <section className="kw-card">
        <h1>Profil</h1>
        <ActionForm intent="profile-update" returnTo="/profil">
          <FormField label="Nama" name="name" required defaultValue={participant.name} />
          <FormField label="Email" name="email" type="email" required defaultValue={participant.email} />
          <label>Foto profil<input name="foto" type="file" accept=".jpg,.jpeg,.png,.webp" /></label>
          <button className="kw-button" type="submit">Simpan profil</button>
        </ActionForm>
        <hr />
        <ActionForm intent="password-update" returnTo="/profil">
          <FormField label="Kata sandi lama" name="password_lama" type="password" required />
          <FormField label="Kata sandi baru" name="password_baru" type="password" required />
          <FormField label="Ulangi kata sandi baru" name="password_baru_confirmation" type="password" required />
          <button className="kw-button" type="submit">Ubah kata sandi</button>
        </ActionForm>
      </section>
    );
  }

  if (segments[0] === "panitia") {
    const staff = await requireUser("panitia", route);
    if (route === "/panitia/dashboard" || route === "/panitia/karya") {
      const page = currentPage(params);
      const status = value(params, "status");
      const search = value(params, "q");
      const pageSize = route === "/panitia/dashboard" ? 8 : 12;
      const works = await query<Work>(
        `SELECT k.*, u.name AS participant_name, u.email AS participant_email
           FROM karya k JOIN users u ON u.id = k.user_id
          WHERE ($1::text = '' OR k.status = $1)
            AND ($2::text = '' OR k.judul ILIKE '%' || $2 || '%' OR k.nama_peserta ILIKE '%' || $2 || '%')
          ORDER BY k.created_at DESC
          LIMIT $3 OFFSET $4`,
        [status, search, pageSize + 1, (page - 1) * pageSize],
      );
      const [[counts], dailyUploads, recentHistory] = await Promise.all([
        query<{
          participants: number;
          works: number;
          candidates: number;
          winners: number;
          ai: number;
          menunggu: number;
          ditinjau: number;
          diverifikasi: number;
          ditolak: number;
        }>(
          `SELECT (SELECT COUNT(*)::int FROM users WHERE role = 'peserta') AS participants,
                  (SELECT COUNT(*)::int FROM karya) AS works,
                  (SELECT COUNT(*)::int FROM karya WHERE is_kandidat = TRUE) AS candidates,
                  (SELECT COUNT(*)::int FROM karya WHERE peringkat IS NOT NULL) AS winners,
                  (SELECT COUNT(*)::int FROM karya WHERE perlu_cek_ai = TRUE) AS ai,
                  (SELECT COUNT(*)::int FROM karya WHERE status = 'menunggu') AS menunggu,
                  (SELECT COUNT(*)::int FROM karya WHERE status = 'ditinjau') AS ditinjau,
                  (SELECT COUNT(*)::int FROM karya WHERE status = 'diverifikasi') AS diverifikasi,
                  (SELECT COUNT(*)::int FROM karya WHERE status = 'ditolak') AS ditolak`,
        ),
        query<{ day: string; count: number }>(
          `WITH days AS (
             SELECT generate_series(CURRENT_DATE - 13, CURRENT_DATE, INTERVAL '1 day')::date AS day
           ), uploads AS (
             SELECT created_at::date AS day, COUNT(*)::int AS count
               FROM karya
              WHERE created_at >= CURRENT_DATE - 13
              GROUP BY created_at::date
           )
           SELECT TO_CHAR(days.day, 'YYYY-MM-DD') AS day, COALESCE(uploads.count, 0)::int AS count
             FROM days LEFT JOIN uploads ON uploads.day = days.day
            ORDER BY days.day`,
        ),
        query<{ id: number; name: string; aksi: string; keterangan: string; created_at: Date }>(
          `SELECT r.id, u.name, r.aksi, r.keterangan, r.created_at
             FROM riwayat r JOIN users u ON u.id = r.user_id
            ORDER BY r.created_at DESC LIMIT 8`,
        ),
      ]);
      const statusEntries = [
        ["menunggu", "Belum ditinjau", counts?.menunggu ?? 0],
        ["ditinjau", "Sedang ditinjau", counts?.ditinjau ?? 0],
        ["diverifikasi", "Lolos", counts?.diverifikasi ?? 0],
        ["ditolak", "Tidak lolos", counts?.ditolak ?? 0],
      ] as const;
      const summaryEntries = [
        ["Total peserta", counts?.participants ?? 0],
        ["Karya masuk", counts?.works ?? 0],
        ["Kandidat", counts?.candidates ?? 0],
        ["Pemenang", counts?.winners ?? 0],
        ["Perlu pemeriksaan AI", counts?.ai ?? 0],
      ] as const;
      const maxDailyUploads = Math.max(1, ...dailyUploads.map((day) => day.count));
      const chartPoints = dailyUploads.map((day, index) => {
        const x = dailyUploads.length === 1 ? 320 : index * 640 / (dailyUploads.length - 1);
        const y = 150 - day.count / maxDailyUploads * 150;
        return `${x.toFixed(2)},${y.toFixed(2)}`;
      }).join(" ");
      return (
        <section className="kw-stack">
          <h1>Dashboard panitia</h1>
          {staff.role === "rw" ? <p>Pengurus RW · <Link href="/panitia/kelola-panitia">Kelola panitia</Link></p> : null}
          <div className="kw-grid">{summaryEntries.map(([label, count]) => <div className="kw-card" key={label}><strong>{count.toLocaleString("id-ID")}</strong><p>{label}</p></div>)}</div>
          <div className="kw-grid">
            {statusEntries.map(([status, label, count]) => (
              <article className="kw-card" key={status}>
                <p>{label}</p>
                <strong>{count.toLocaleString("id-ID")}</strong>
              </article>
            ))}
          </div>
          <section className="kw-card kw-stack">
            <div className="kw-inline"><h2>Tren unggahan karya harian</h2><span className="kw-muted">14 hari terakhir</span></div>
            <svg className="kw-upload-chart" viewBox="0 0 640 150" preserveAspectRatio="none" role="img" aria-label="Grafik tren unggahan karya 14 hari terakhir">
              <polyline points={chartPoints} fill="none" stroke="#ea580c" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
            <div className="kw-chart-labels">
              {dailyUploads.map((day) => (
                <span key={day.day}>{new Intl.DateTimeFormat("id-ID", { day: "numeric", month: "short", timeZone: "Asia/Jakarta" }).format(dateInstant(`${day.day}T12:00:00`))}</span>
              ))}
            </div>
          </section>
          <section className="kw-card kw-stack">
            <h2>Aktivitas terbaru</h2>
            {recentHistory.length ? recentHistory.map((item) => (
              <p key={item.id}><strong>{item.name}</strong> · {item.aksi}: {item.keterangan} <small>{dateLabel(item.created_at)}</small></p>
            )) : <p className="kw-muted">Belum ada aktivitas.</p>}
          </section>
          <form className="kw-inline" method="get">
            <input name="q" placeholder="Cari karya atau peserta" defaultValue={search} />
            <select name="status" defaultValue={status}><option value="">Semua status</option>{["menunggu", "ditinjau", "diverifikasi", "ditolak"].map((item) => <option key={item}>{item}</option>)}</select>
            <button className="kw-button" type="submit">Filter</button>
          </form>
          {works.slice(0, pageSize).map((work) => <article className="kw-card" key={work.id}><div className="kw-inline"><h3>{work.judul}</h3><span>{work.status}</span></div><p>{work.participant_name} · {work.participant_email}</p><p>{work.nama_peserta}</p><Link href={`/panitia/karya/${work.id}`}>Tinjau karya</Link></article>)}
          <Pagination path={route} page={page} hasNext={works.length > pageSize} filters={{ ...(status ? { status } : {}), ...(search ? { q: search } : {}) }} />
          <div className="kw-inline">{["/panitia/ai-detector", "/panitia/kandidat", "/panitia/pemenang", "/panitia/pengumuman", "/panitia/lomba", "/panitia/notifikasi", "/panitia/riwayat", "/panitia/profil"].map((item) => <Link key={item} href={item}>{item.split("/").pop()}</Link>)}</div>
        </section>
      );
    }

    if (segments[1] === "karya" && segments.length === 3) {
      const [work] = await query<Work>(
        `SELECT k.*, u.name AS participant_name, u.email AS participant_email
           FROM karya k JOIN users u ON u.id = k.user_id
          WHERE k.id = $1`,
        [Number(segments[2])],
      );
      if (!work) notFound();
      if (work.status === "menunggu") {
        await query("UPDATE karya SET status = 'ditinjau', updated_at = CURRENT_TIMESTAMP WHERE id = $1", [work.id]);
        await createNotification(work.user_id, "Karyamu sedang ditinjau oleh panitia.");
        await recordActivity(staff.id, "ubah_status", `Mengubah status karya ${work.judul} menjadi ditinjau.`);
      }
      return (
        <section className="kw-card kw-stack">
          <h1>{work.judul}</h1><p>{work.participant_name} · {work.participant_email}</p>
          <img className="kw-poster" src={`/karya/${work.id}/poster`} alt={`Poster ${work.judul}`} />
          <p>{work.deskripsi}</p>
          <ActionForm intent="work-status" returnTo={route}>
            <input type="hidden" name="work_id" value={work.id} />
            <label>Status<select name="status" defaultValue={work.status}>{["menunggu", "ditinjau", "diverifikasi", "ditolak"].map((item) => <option key={item}>{item}</option>)}</select></label>
            <FormField label="Catatan panitia" name="catatan_panitia" defaultValue={work.catatan_panitia ?? ""} />
            <button className="kw-button" type="submit">Simpan status</button>
          </ActionForm>
        </section>
      );
    }

    if (route === "/panitia/ai-detector") {
      const page = currentPage(params);
      const works = await query<Work>(
        `SELECT k.*, u.name AS participant_name FROM karya k
           JOIN users u ON u.id = k.user_id
          ORDER BY k.ai_skor DESC NULLS LAST, k.created_at DESC LIMIT 13 OFFSET $1`,
        [(page - 1) * 12],
      );
      return <section className="kw-stack"><h1>AI Detector</h1>{works.slice(0, 12).map((work) => <article className="kw-card" key={work.id}><h3>{work.judul} · {work.participant_name}</h3><p>Status: {work.ai_status} · Skor: {work.ai_skor ?? "belum tersedia"} · Perlu ditinjau: {work.perlu_cek_ai ? "Ya" : "Tidak"}</p><div className="kw-inline"><Link href={`/panitia/karya/${work.id}`}>Tinjau karya</Link>{work.perlu_cek_ai && ["gagal", "dilewati"].includes(work.ai_status) ? <ActionForm intent="detector-retry"><input type="hidden" name="work_id" value={work.id} /><button className="kw-button secondary" type="submit">Periksa ulang</button></ActionForm> : null}</div></article>)}<Pagination path={route} page={page} hasNext={works.length > 12} /></section>;
    }

    if (route === "/panitia/kandidat") {
      const page = currentPage(params);
      const candidates = await query<Work>(
        `SELECT k.*, u.name AS participant_name FROM karya k
           JOIN users u ON u.id = k.user_id
          WHERE k.status = 'diverifikasi' ORDER BY k.created_at DESC LIMIT 13 OFFSET $1`,
        [(page - 1) * 12],
      );
      return <section className="kw-stack"><h1>Kandidat pemenang</h1>{candidates.slice(0, 12).map((work) => <article className="kw-card kw-inline" key={work.id}><span>{work.judul} · {work.participant_name}</span><span>{work.is_kandidat ? "Kandidat" : ""}</span><ActionForm intent="candidate-toggle"><input type="hidden" name="work_id" value={work.id} /><button className="kw-button secondary" type="submit">{work.is_kandidat ? "Lepas kandidat" : "Pilih kandidat"}</button></ActionForm></article>)}<Pagination path={route} page={page} hasNext={candidates.length > 12} /></section>;
    }

    if (route === "/panitia/pemenang") {
      const candidates = await query<Work>(
        `SELECT k.*, u.name AS participant_name FROM karya k
           JOIN users u ON u.id = k.user_id
          WHERE k.status = 'diverifikasi' AND k.is_kandidat = TRUE
          ORDER BY k.created_at DESC`,
      );
      const winners = await query<Work>(
        `SELECT k.*, u.name AS participant_name FROM karya k
           JOIN users u ON u.id = k.user_id
          WHERE k.peringkat IS NOT NULL ORDER BY k.peringkat`,
      );
      return (
        <section className="kw-stack">
          <h1>Pilih pemenang</h1>
          {winners.map((winner) => <p className="kw-card" key={winner.id}>Peringkat {winner.peringkat}: {winner.judul} — {winner.participant_name}</p>)}
          <ActionForm intent="winners-save">
            {[1, 2, 3].map((rank) => <label key={rank}>Peringkat {rank}<select name="peringkat" required defaultValue=""><option value="" disabled>Pilih karya</option>{candidates.map((work) => <option value={work.id} key={work.id}>{work.judul} — {work.participant_name}</option>)}</select></label>)}
            <button className="kw-button" type="submit">Simpan pilihan</button>
          </ActionForm>
          <ActionForm intent="winners-publish"><button className="kw-button" type="submit">Publikasikan pemenang</button></ActionForm>
        </section>
      );
    }

    if (route === "/panitia/pengumuman") {
      const page = currentPage(params);
      const announcements = await query<Announcement>(
        "SELECT * FROM pengumuman ORDER BY created_at DESC LIMIT 11 OFFSET $1",
        [(page - 1) * 10],
      );
      return (
        <section className="kw-stack">
          <h1>Kelola pengumuman</h1>
          <ActionForm intent="announcement-save" returnTo={route}>
            <FormField label="Judul" name="judul" required />
            <FormTextArea label="Isi" name="isi" required />
            <label>Kategori<select name="kategori"><option value="umum">Umum</option><option value="jadwal">Jadwal</option><option value="hasil">Hasil lomba</option></select></label>
            <label><span>Publikasikan</span><input name="dipublikasi" type="checkbox" defaultChecked /></label>
            <label><span>Sematkan</span><input name="disematkan" type="checkbox" /></label>
            <button className="kw-button" type="submit">Simpan pengumuman</button>
          </ActionForm>
          {announcements.slice(0, 10).map((item) => <article className="kw-card kw-stack" key={item.id}><h3>{item.judul}</h3><ActionForm intent="announcement-save" returnTo={route}><input type="hidden" name="announcement_id" value={item.id} /><FormField label="Judul" name="judul" required defaultValue={item.judul} /><FormTextArea label="Isi" name="isi" required defaultValue={item.isi} /><label>Kategori<select name="kategori" defaultValue={item.kategori}><option value="umum">Umum</option><option value="jadwal">Jadwal</option><option value="hasil">Hasil lomba</option></select></label><label><span>Publikasikan</span><input name="dipublikasi" type="checkbox" defaultChecked={item.dipublikasi} /></label><label><span>Sematkan</span><input name="disematkan" type="checkbox" defaultChecked={item.disematkan} /></label><button className="kw-button secondary" type="submit">Perbarui</button></ActionForm><ActionForm intent="announcement-delete" returnTo={route}><input type="hidden" name="announcement_id" value={item.id} /><button className="kw-button secondary" type="submit">Hapus</button></ActionForm></article>)}
          <Pagination path={route} page={page} hasNext={announcements.length > 10} />
        </section>
      );
    }

    if (route === "/panitia/notifikasi" || route === "/panitia/riwayat") {
      const page = currentPage(params);
      const table = route.endsWith("notifikasi") ? "notifikasi" : "riwayat";
      const rows = table === "notifikasi"
        ? await query<{ id: number; user_id: number; pesan: string; created_at: Date; name: string }>(
            `SELECT n.id, n.user_id, n.pesan, n.created_at, u.name
               FROM notifikasi n JOIN users u ON u.id = n.user_id
               ORDER BY n.created_at DESC LIMIT 13 OFFSET $1`,
            [(page - 1) * 12],
          )
        : await query<{ id: number; user_id: number; aksi: string; keterangan: string; created_at: Date; name: string }>(
            `SELECT r.id, r.user_id, r.aksi, r.keterangan, r.created_at, u.name
               FROM riwayat r JOIN users u ON u.id = r.user_id
              ORDER BY r.created_at DESC LIMIT 13 OFFSET $1`,
            [(page - 1) * 12],
          );
      return <section className="kw-stack"><h1>{table === "notifikasi" ? "Notifikasi" : "Riwayat aktivitas"}</h1>{rows.slice(0, 12).map((row) => <article className="kw-card" key={row.id}><strong>{row.name}</strong><p>{"pesan" in row ? row.pesan : `${row.aksi}: ${row.keterangan}`}</p><small>{dateLabel(row.created_at)}</small></article>)}<Pagination path={route} page={page} hasNext={rows.length > 12} /></section>;
    }

    if (route === "/panitia/profil") {
      return (
        <section className="kw-card">
          <h1>Profil panitia</h1>
          <ActionForm intent="profile-update" returnTo={route}>
            <FormField label="Nama" name="name" required defaultValue={staff.name} />
            <FormField label="Email" name="email" type="email" required defaultValue={staff.email} />
            <label>Foto profil<input name="foto" type="file" accept=".jpg,.jpeg,.png,.webp" /></label>
            <button className="kw-button" type="submit">Simpan profil</button>
          </ActionForm>
        </section>
      );
    }

    if (route === "/panitia/lomba") {
      const competitions = await query<Competition>(
        `SELECT l.*, COUNT(k.id)::int AS peserta FROM lombas l
           LEFT JOIN karya k ON k.lomba_id = l.id
          GROUP BY l.id ORDER BY l.created_at DESC`,
      );
      return <section className="kw-stack"><h1>Kelola lomba</h1><Link className="kw-button" href="/panitia/lomba/tambah">Tambah lomba</Link>{competitions.map((item) => <article className="kw-card kw-inline" key={item.id ?? item.slug}><span>{item.nama} · {item.status} · {item.peserta} peserta · batas {dateLabel(item.batas_pendaftaran)}</span><Link href={`/panitia/lomba/${item.id}/edit`}>Edit lomba</Link><ActionForm intent="competition-delete" returnTo={route}><input type="hidden" name="competition_id" value={item.id ?? ""} /><button className="kw-button secondary" type="submit">Hapus</button></ActionForm></article>)}</section>;
    }

    if (route === "/panitia/kelola-panitia" && staff.role === "rw") {
      const page = currentPage(params);
      const members = await query<{ id: number; name: string; email: string; aktif: boolean; rt_nama: string }>(
        `SELECT u.id, u.name, u.email, u.aktif, r.nama AS rt_nama
           FROM users u LEFT JOIN rts r ON r.id = u.rt_id
          WHERE u.role = 'panitia' ORDER BY u.name LIMIT 16 OFFSET $1`,
        [(page - 1) * 15],
      );
      return <section className="kw-stack"><h1>Kelola panitia</h1><Link className="kw-button" href="/panitia/kelola-panitia/tambah">Tambah panitia</Link>{members.slice(0, 15).map((member) => <article className="kw-card kw-inline" key={member.id}><span>{member.name} · {member.email} · {member.rt_nama}</span><Link href={`/panitia/kelola-panitia/${member.id}/edit`}>Edit</Link><form action={submitAction}><input type="hidden" name="intent" value="staff-toggle" /><input type="hidden" name="staff_id" value={member.id} /><input type="hidden" name="return_to" value={route} /><button className="kw-button secondary" type="submit">{member.aktif ? "Nonaktifkan" : "Aktifkan"}</button></form></article>)}<Pagination path={route} page={page} hasNext={members.length > 15} /></section>;
    }

    if (route === "/panitia/kelola-panitia/tambah" && staff.role === "rw") {
      const rts = await query<{ id: number; nama: string }>("SELECT id, nama FROM rts WHERE aktif = TRUE ORDER BY nama");
      return <section className="kw-card"><h1>Tambah panitia</h1><ActionForm intent="staff-create" returnTo={route}><FormField label="Nama" name="name" required /><FormField label="Email" name="email" type="email" required /><FormField label="Kata sandi" name="password" type="password" required /><FormField label="Ulangi kata sandi" name="password_confirmation" type="password" required /><label>RT penugasan<select name="rt_id" required><option value="">Pilih RT</option>{rts.map((rt) => <option key={rt.id} value={rt.id}>{rt.nama}</option>)}<option value="custom">Masukkan RT lainnya</option></select></label><FormField label="Kode RT baru (jika memilih RT lainnya)" name="rt_baru_kode" /><button className="kw-button" type="submit">Buat akun panitia</button></ActionForm></section>;
    }

    if (route === "/panitia/lomba/tambah") {
      const rts = await query<{ id: number; nama: string }>(
        `SELECT id, nama FROM rts WHERE aktif = TRUE AND ($1::text = 'rw' OR id = $2) ORDER BY nama`,
        [staff.role, staff.rt_id],
      );
      return <section className="kw-card"><h1>Tambah lomba</h1><ActionForm intent="competition-create" returnTo={route}><FormField label="Nama lomba" name="nama" required /><FormField label="Tagline" name="tagline" /><FormTextArea label="Deskripsi" name="deskripsi" /><FormField label="Kategori" name="kategori" /><label>Sampul lomba<input name="gambar" type="file" accept=".jpg,.jpeg,.png,.webp" /></label><FormField label="Buka pendaftaran" name="buka_pendaftaran" type="datetime-local" /><FormField label="Batas pendaftaran" name="batas_pendaftaran" type="datetime-local" required /><label>Cakupan<select name="cakupan"><option value="semua">Semua RT</option><option value="rt">RT tertentu</option></select></label><label>RT penugasan<select name="rt_id"><option value="">Pilih RT</option>{rts.map((rt) => <option value={rt.id} key={rt.id}>{rt.nama}</option>)}</select></label><FormTextArea label="Ketentuan (satu per baris)" name="ketentuan_text" /><label>Status<select name="status"><option value="aktif">Aktif</option><option value="draft">Draft</option><option value="selesai">Selesai</option></select></label><button className="kw-button" type="submit">Simpan lomba</button></ActionForm></section>;
    }

    if (segments[1] === "lomba" && segments.length === 4 && segments[3] === "edit") {
      const competitionId = Number(segments[2]);
      const [competition] = await query<Competition & {
        ketentuan: string | string[] | null;
        dibuat_oleh: number | null;
      }>("SELECT * FROM lombas WHERE id = $1 LIMIT 1", [competitionId]);
      if (!competition?.id || competition.dibuat_oleh !== staff.id) {
        notFound();
      }

      let terms = "";
      if (Array.isArray(competition.ketentuan)) {
        terms = competition.ketentuan.join("\n");
      } else if (typeof competition.ketentuan === "string") {
        try {
          const parsed: unknown = JSON.parse(competition.ketentuan);
          terms = Array.isArray(parsed) ? parsed.join("\n") : competition.ketentuan;
        } catch {
          terms = competition.ketentuan;
        }
      }

      const rts = await query<{ id: number; nama: string }>(
        `SELECT id, nama FROM rts WHERE aktif = TRUE AND ($1::text = 'rw' OR id = $2) ORDER BY nama`,
        [staff.role, staff.rt_id],
      );
      return (
        <section className="kw-card">
          <h1>Edit lomba</h1>
          <ActionForm intent="competition-update" returnTo="/panitia/lomba">
            <input type="hidden" name="competition_id" value={competition.id} />
            <FormField label="Nama lomba" name="nama" required defaultValue={competition.nama} />
            <FormField label="Tagline" name="tagline" defaultValue={competition.tagline ?? ""} />
            <FormTextArea label="Deskripsi" name="deskripsi" defaultValue={competition.deskripsi ?? ""} />
            <FormField label="Kategori" name="kategori" defaultValue={competition.kategori ?? ""} />
            <label>Sampul lomba baru<input name="gambar" type="file" accept=".jpg,.jpeg,.png,.webp" /></label>
            <FormField
              label="Buka pendaftaran"
              name="buka_pendaftaran"
              type="datetime-local"
              defaultValue={dateTimeLocalValue(competition.buka_pendaftaran)}
            />
            <FormField
              label="Batas pendaftaran"
              name="batas_pendaftaran"
              type="datetime-local"
              required
              defaultValue={dateTimeLocalValue(competition.batas_pendaftaran)}
            />
            <label>Cakupan
              <select name="cakupan" defaultValue={competition.cakupan}>
                <option value="semua">Semua RT</option>
                <option value="rt">RT tertentu</option>
              </select>
            </label>
            <label>RT penugasan
              <select name="rt_id">
                <option value="">Pilih RT</option>
                {rts.map((rt) => <option value={rt.id} key={rt.id}>{rt.nama}</option>)}
              </select>
            </label>
            <FormTextArea label="Ketentuan (satu per baris)" name="ketentuan_text" defaultValue={terms} />
            <label>Status
              <select name="status" defaultValue={competition.status}>
                <option value="aktif">Aktif</option>
                <option value="draft">Draft</option>
                <option value="selesai">Selesai</option>
              </select>
            </label>
            <button className="kw-button" type="submit">Perbarui lomba</button>
          </ActionForm>
        </section>
      );
    }

    if (segments[1] === "kelola-panitia" && segments.length === 4 && segments[3] === "edit" && staff.role === "rw") {
      const staffId = Number(segments[2]);
      const [member] = await query<{ id: number; name: string; email: string; rt_id: number | null }>(
        "SELECT id, name, email, rt_id FROM users WHERE id = $1 AND role = 'panitia' LIMIT 1",
        [staffId],
      );
      if (!member) {
        notFound();
      }
      const rts = await query<{ id: number; nama: string }>(
        "SELECT id, nama FROM rts WHERE aktif = TRUE OR id = $1 ORDER BY nama",
        [member.rt_id],
      );
      return (
        <section className="kw-card">
          <h1>Edit panitia</h1>
          <ActionForm intent="staff-update" returnTo="/panitia/kelola-panitia">
            <input type="hidden" name="staff_id" value={member.id} />
            <FormField label="Nama" name="name" required defaultValue={member.name} />
            <FormField label="Email" name="email" type="email" required defaultValue={member.email} />
            <label>RT penugasan
              <select name="rt_id" required defaultValue={member.rt_id ?? ""}>
                <option value="">Pilih RT</option>
                {rts.map((rt) => <option value={rt.id} key={rt.id}>{rt.nama}</option>)}
                <option value="custom">Masukkan RT lainnya</option>
              </select>
            </label>
            <FormField label="Kode RT baru (jika memilih RT lainnya)" name="rt_baru_kode" />
            <button className="kw-button" type="submit">Simpan perubahan</button>
          </ActionForm>
        </section>
      );
    }

    return notFound();
  }

  return notFound();
}

export default async function CatchAllPage({
  params,
  searchParams,
}: {
  params: Promise<{ segments?: string[] }>;
  searchParams: Promise<SearchParams>;
}) {
  const [{ segments = [] }, resolvedSearchParams] = await Promise.all([params, searchParams]);
  const user = await currentUser();
  const content = await renderPage(segments, resolvedSearchParams, user);
  return shell(content, resolvedSearchParams, user);
}
