"use client";

import Link from "next/link";
import { useParams } from "next/navigation";

/**
 * Backend invite acceptance is not wired yet (POST /api/v1/users/invite returns 501).
 * This page documents the flow for when the API exists.
 */
export default function InvitePage() {
  const params = useParams();
  const token = typeof params.token === "string" ? params.token : "";

  return (
    <div className="flex min-h-screen items-center justify-center bg-zinc-100 p-4 dark:bg-zinc-950">
      <div className="w-full max-w-md rounded-xl border border-zinc-200 bg-white p-6 shadow-sm dark:border-zinc-800 dark:bg-zinc-900">
        <h1 className="text-lg font-semibold text-zinc-900 dark:text-zinc-50">Accept invitation</h1>
        <p className="mt-2 text-sm text-zinc-600 dark:text-zinc-400">
          Invite acceptance requires a backend endpoint to validate the token and set a password. The CMM backend
          currently returns 501 for programmatic invites; use the seed script or admin tooling to create users in
          development.
        </p>
        <p className="mt-4 font-mono text-xs break-all text-zinc-700 dark:text-zinc-300">{token || "(no token)"}</p>
        <p className="mt-6 text-sm">
          <Link href="/login" className="text-zinc-900 underline dark:text-zinc-100">
            Back to sign in
          </Link>
        </p>
      </div>
    </div>
  );
}
