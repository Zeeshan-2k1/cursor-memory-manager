"use client";

import { useMutation } from "@tanstack/react-query";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { apiFetch } from "@/lib/api";

export function UsersManagement({ projectId }: { projectId: string }) {
  const [email, setEmail] = useState("");
  const [role, setRole] = useState<"VIEWER" | "DEVELOPER" | "MANAGER">("DEVELOPER");
  const [msg, setMsg] = useState<string | null>(null);

  const invite = useMutation({
    mutationFn: async () => {
      const res = await apiFetch("/api/v1/users/invite", {
        method: "POST",
        body: JSON.stringify({ email, projectId, role }),
      });
      const text = await res.text();
      if (res.status === 501) {
        return { stub: true, text };
      }
      if (!res.ok) {
        throw new Error(text);
      }
      return { stub: false, text };
    },
    onSuccess: (data) => {
      setMsg(data.stub ? "Invite API returns 501 — email provider not configured." : "Invite sent.");
    },
    onError: (e) => setMsg((e as Error).message),
  });

  return (
    <div className="space-y-8">
      <div className="rounded-xl border border-zinc-200 p-4 dark:border-zinc-800">
        <h3 className="font-medium text-zinc-900 dark:text-zinc-50">Invite user</h3>
        <div className="mt-4 grid gap-3 sm:grid-cols-2">
          <div>
            <Label htmlFor="em">Email</Label>
            <Input id="em" type="email" value={email} onChange={(e) => setEmail(e.target.value)} />
          </div>
          <div>
            <Label htmlFor="role">Role</Label>
            <select
              id="role"
              className="mt-1 w-full rounded-lg border border-zinc-300 bg-white px-2 py-2 text-sm dark:border-zinc-600 dark:bg-zinc-950"
              value={role}
              onChange={(e) => setRole(e.target.value as typeof role)}
            >
              <option value="VIEWER">Viewer</option>
              <option value="DEVELOPER">Developer</option>
              <option value="MANAGER">Manager</option>
            </select>
          </div>
        </div>
        <Button type="button" className="mt-4" onClick={() => void invite.mutate()} disabled={invite.isPending}>
          Send invite
        </Button>
        {msg ? <p className="mt-2 text-sm text-zinc-600">{msg}</p> : null}
      </div>

      <div>
        <h3 className="font-medium text-zinc-900 dark:text-zinc-50">Role table</h3>
        <p className="mt-2 text-sm text-zinc-500">
          Listing project members requires a dedicated API. Use Prisma or seed scripts in development. Promote/demote
          via PUT /api/v1/users/:id/role when you have target user IDs.
        </p>
        <div className="mt-4 overflow-x-auto rounded border border-zinc-200 dark:border-zinc-800">
          <table className="w-full min-w-[480px] text-left text-sm">
            <thead className="bg-zinc-50 dark:bg-zinc-900">
              <tr>
                <th className="p-2">User</th>
                <th className="p-2">Role</th>
                <th className="p-2">Activity</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td colSpan={3} className="p-4 text-center text-zinc-500">
                  No directory endpoint — placeholder for submissions, approvals, last active.
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
