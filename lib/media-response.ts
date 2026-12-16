import { currentUser, hasPanitiaAccess } from "@/lib/auth";
import { query } from "@/lib/db";
import { isManagedUploadPath, readUpload } from "@/lib/storage";

function missing(): Response {
  return new Response("Not found", { status: 404 });
}

async function imageResponse(key: string): Promise<Response> {
  const file = await readUpload(key);
  return new Response(Buffer.from(file.body), {
    headers: {
      "Content-Type": file.contentType,
      "X-Content-Type-Options": "nosniff",
      "Cache-Control": "private, max-age=3600",
    },
  });
}

export async function servePoster(workId: number): Promise<Response> {
  const [work] = await query<{ user_id: number; status: string; file_poster: string }>(
    "SELECT user_id, status, file_poster FROM karya WHERE id = $1 LIMIT 1",
    [workId],
  );
  if (!work) {
    return missing();
  }

  const user = await currentUser();
  if (work.status !== "diverifikasi" && (!user || (user.id !== work.user_id && !hasPanitiaAccess(user)))) {
    return missing();
  }
  if (!isManagedUploadPath(work.file_poster)) {
    return missing();
  }

  return imageResponse(work.file_poster);
}

export async function serveProfilePhoto(userId: number): Promise<Response> {
  const [user] = await query<{ foto_profil: string | null }>(
    "SELECT foto_profil FROM users WHERE id = $1 LIMIT 1",
    [userId],
  );
  if (!user?.foto_profil || !isManagedUploadPath(user.foto_profil)) {
    return missing();
  }
  return imageResponse(user.foto_profil);
}

export async function serveCompetitionCover(competitionId: number): Promise<Response> {
  const [competition] = await query<{ gambar: string | null }>(
    "SELECT gambar FROM lombas WHERE id = $1 LIMIT 1",
    [competitionId],
  );
  if (!competition?.gambar || !isManagedUploadPath(competition.gambar)) {
    return missing();
  }
  return imageResponse(competition.gambar);
}

export async function serveReferencedUpload(key: string): Promise<Response> {
  if (!isManagedUploadPath(key)) {
    return missing();
  }

  const [work] = await query<{ id: number }>(
    "SELECT id FROM karya WHERE file_poster = $1 LIMIT 1",
    [key],
  );
  if (work) {
    return servePoster(work.id);
  }

  const [profile] = await query<{ id: number }>(
    "SELECT id FROM users WHERE foto_profil = $1 LIMIT 1",
    [key],
  );
  if (profile) {
    return serveProfilePhoto(profile.id);
  }

  const [competition] = await query<{ id: number }>(
    "SELECT id FROM lombas WHERE gambar = $1 LIMIT 1",
    [key],
  );
  if (competition) {
    return serveCompetitionCover(competition.id);
  }

  return missing();
}
