import { NextResponse } from "next/server";
import { jsonBackendUnreachable } from "@/lib/backend-unreachable";
import { getBackendUrl } from "@/lib/server-backend";

/**
 * Proxies login to the Fastify API and forwards Set-Cookie (refresh token) to the browser.
 */
export async function POST(req: Request): Promise<Response> {
  const body = await req.text();
  const backend = getBackendUrl();
  let r: Response;
  try {
    r = await fetch(`${backend}/api/v1/auth/login`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body,
    });
  } catch {
    return jsonBackendUnreachable(backend);
  }
  const text = await r.text();
  const res = new NextResponse(text, { status: r.status });
  const getSetCookie = (r.headers as { getSetCookie?: () => string[] }).getSetCookie?.();
  if (getSetCookie && getSetCookie.length > 0) {
    for (const c of getSetCookie) {
      res.headers.append("Set-Cookie", c);
    }
  } else {
    const single = r.headers.get("set-cookie");
    if (single) {
      res.headers.append("Set-Cookie", single);
    }
  }
  return res;
}
