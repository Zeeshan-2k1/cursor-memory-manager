import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { jsonBackendUnreachable } from "@/lib/backend-unreachable";
import { getBackendUrl } from "@/lib/server-backend";

export async function POST(): Promise<Response> {
  const cookieStore = await cookies();
  const cookieHeader = cookieStore
    .getAll()
    .map((c) => `${c.name}=${c.value}`)
    .join("; ");
  const backend = getBackendUrl();
  let r: Response;
  try {
    r = await fetch(`${backend}/api/v1/auth/refresh`, {
      method: "POST",
      headers: cookieHeader ? { Cookie: cookieHeader } : {},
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
