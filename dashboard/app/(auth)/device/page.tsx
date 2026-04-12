"use client";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { apiFetch } from "@/lib/api";
import Link from "next/link";
import { useSession } from "next-auth/react";
import { useState } from "react";

export default function DeviceConnectPage() {
  const { data: session, status } = useSession();
  const [code, setCode] = useState("");
  const [msg, setMsg] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setErr(null);
    setMsg(null);
    if (!session?.accessToken) {
      setErr("Not signed in");
      return;
    }
    setLoading(true);
    try {
      // Use apiFetch so an expired backend JWT is refreshed via /api/auth/refresh before retry (raw fetch caused 401 invalid_token).
      const r = await apiFetch("/api/v1/auth/device/approve", {
        method: "POST",
        body: JSON.stringify({ user_code: code }),
      });
      const json: unknown = await r.json().catch(() => ({}));
      if (!r.ok) {
        const o = typeof json === "object" && json !== null ? json : {};
        const emsg =
          "error" in o && typeof (o as { error?: unknown }).error === "string"
            ? (o as { error: string }).error
            : "Request failed";
        setErr(emsg);
        return;
      }
      setMsg("Your terminal is now connected. You can close this tab.");
      setCode("");
    } finally {
      setLoading(false);
    }
  }

  if (status === "loading") {
    return (
      <div className="flex min-h-screen items-center justify-center bg-zinc-100 dark:bg-zinc-950">
        <p className="text-sm text-zinc-500">Loading…</p>
      </div>
    );
  }

  if (status === "unauthenticated") {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center gap-4 bg-zinc-100 p-4 dark:bg-zinc-950">
        <p className="text-center text-zinc-700 dark:text-zinc-300">Sign in to connect your CLI.</p>
        <Link
          href="/login?callbackUrl=/device"
          className="rounded-lg bg-zinc-900 px-4 py-2 text-sm text-white dark:bg-zinc-100 dark:text-zinc-900"
        >
          Sign in
        </Link>
      </div>
    );
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-zinc-100 p-4 dark:bg-zinc-950">
      <div className="w-full max-w-md rounded-xl border border-zinc-200 bg-white p-6 shadow-sm dark:border-zinc-800 dark:bg-zinc-900">
        <h1 className="text-lg font-semibold text-zinc-900 dark:text-zinc-50">Connect CLI</h1>
        <p className="mt-1 text-sm text-zinc-600 dark:text-zinc-400">
          Enter the code from your terminal, then approve access.
        </p>
        <form className="mt-6 space-y-4" onSubmit={onSubmit}>
          <div>
            <Label htmlFor="code">Device code</Label>
            <Input
              id="code"
              placeholder="ABCD-1234"
              value={code}
              onChange={(e) => setCode(e.target.value)}
              autoComplete="off"
              className="font-mono"
            />
          </div>
          {err ? <p className="text-sm text-red-600">{err}</p> : null}
          {msg ? <p className="text-sm text-green-700 dark:text-green-400">{msg}</p> : null}
          <Button type="submit" className="w-full" disabled={loading}>
            {loading ? "Connecting…" : "Connect terminal"}
          </Button>
        </form>
      </div>
    </div>
  );
}
