import { servePoster } from "@/lib/media-response";

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const { id } = await context.params;
  const workId = Number(id);
  if (!Number.isSafeInteger(workId) || workId < 1) {
    return new Response("Not found", { status: 404 });
  }
  return servePoster(workId);
}
