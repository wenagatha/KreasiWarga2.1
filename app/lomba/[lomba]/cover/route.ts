import { serveCompetitionCover } from "@/lib/media-response";

export async function GET(
  _request: Request,
  context: { params: Promise<{ lomba: string }> },
) {
  const { lomba } = await context.params;
  const competitionId = Number(lomba);
  if (!Number.isSafeInteger(competitionId) || competitionId < 1) {
    return new Response("Not found", { status: 404 });
  }
  return serveCompetitionCover(competitionId);
}
