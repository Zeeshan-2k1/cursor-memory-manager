"use client";

import { getSession, signOut } from "next-auth/react";

const loginPath = "/login";

async function refreshAccessToken(): Promise<string | null> {
  const r = await fetch("/api/auth/refresh", {
    method: "POST",
    credentials: "include",
  });
  if (!r.ok) return null;
  const json: unknown = await r.json();
  if (
    typeof json === "object" &&
    json !== null &&
    "accessToken" in json &&
    typeof (json as { accessToken: unknown }).accessToken === "string"
  ) {
    return (json as { accessToken: string }).accessToken;
  }
  return null;
}

export type ApiFetchOptions = RequestInit;

/**
 * Authenticated fetch to same-origin `/api/v1` (rewritten to backend).
 * Refreshes access token on 401 once, then retries.
 */
export async function apiFetch(path: string, init: ApiFetchOptions = {}): Promise<Response> {
  const session = await getSession();
  let token = session?.accessToken ?? "";
  const { ...rest } = init;
  const headers = new Headers(rest.headers);
  if (token) {
    headers.set("Authorization", `Bearer ${token}`);
  }
  if (rest.body !== undefined) {
    headers.set("Content-Type", headers.get("Content-Type") ?? "application/json");
  }

  let res = await fetch(path, { ...rest, headers, credentials: "include" });

  if (res.status === 401) {
    const newToken = await refreshAccessToken();
    if (newToken) {
      token = newToken;
      const h2 = new Headers(rest.headers);
      h2.set("Authorization", `Bearer ${token}`);
      if (rest.body !== undefined) {
        h2.set("Content-Type", h2.get("Content-Type") ?? "application/json");
      }
      res = await fetch(path, { ...rest, headers: h2, credentials: "include" });
    }
    if (res.status === 401) {
      await signOut({ callbackUrl: loginPath });
    }
  }

  return res;
}

export async function apiJson<T>(path: string, init?: ApiFetchOptions): Promise<T> {
  const res = await apiFetch(path, init);
  if (!res.ok) {
    const text = await res.text();
    throw new Error(text || `HTTP ${res.status}`);
  }
  return (await res.json()) as T;
}
