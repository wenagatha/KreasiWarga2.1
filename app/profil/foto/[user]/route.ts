import { serveProfilePhoto } from "@/lib/media-response";

export async function GET(
  _request: Request,
  context: { params: Promise<{ user: string }> },
) {
  const { user } = await context.params;
  const userId = Number(user);
  if (!Number.isSafeInteger(userId) || userId < 1) {
    return new Response("Not found", { status: 404 });
  }
  return serveProfilePhoto(userId);
}
