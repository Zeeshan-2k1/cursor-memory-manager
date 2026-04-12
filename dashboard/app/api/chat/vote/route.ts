import { auth } from "@/auth";

/**
 * Placeholder for server-side vote persistence (feeds access weighting).
 * Returns 204 so the UI can record feedback optimistically until the backend exposes an endpoint.
 */
export async function POST(req: Request): Promise<Response> {
  const session = await auth();
  if (!session?.accessToken) {
    return Response.json({ error: "Unauthorized" }, { status: 401 });
  }
  await req.json().catch(() => ({}));
  return new Response(null, { status: 204 });
}
