"use client";

import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { z } from "zod";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { apiFetch } from "@/lib/api";

const auditSchema = z.object({
  events: z.array(z.record(z.string(), z.unknown())),
});

export function AuditLogView({ projectId }: { projectId: string }) {
  const [projectFilter, setProjectFilter] = useState(projectId);
  const [userFilter, setUserFilter] = useState("");
  const [actionFilter, setActionFilter] = useState("");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");

  const query = useQuery({
    queryKey: ["audit", projectId],
    queryFn: async () => {
      const res = await apiFetch(`/api/v1/projects/${projectId}/audit`);
      if (!res.ok) throw new Error(await res.text());
      const json: unknown = await res.json();
      return auditSchema.parse(json);
    },
  });

  const events = query.data?.events ?? [];

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap gap-3 rounded-lg border border-zinc-200 bg-zinc-50 p-4 dark:border-zinc-800 dark:bg-zinc-900/50">
        <div>
          <Label>Project</Label>
          <Input value={projectFilter} onChange={(e) => setProjectFilter(e.target.value)} className="mt-1" />
        </div>
        <div>
          <Label>User</Label>
          <Input value={userFilter} onChange={(e) => setUserFilter(e.target.value)} className="mt-1" />
        </div>
        <div>
          <Label>Action type</Label>
          <Input value={actionFilter} onChange={(e) => setActionFilter(e.target.value)} className="mt-1" />
        </div>
        <div>
          <Label>From</Label>
          <Input type="date" value={from} onChange={(e) => setFrom(e.target.value)} className="mt-1" />
        </div>
        <div>
          <Label>To</Label>
          <Input type="date" value={to} onChange={(e) => setTo(e.target.value)} className="mt-1" />
        </div>
      </div>
      <p className="text-sm text-zinc-500">
        Full audit persistence is not enabled in the API yet — events return empty. Filters are ready for when the
        backend stores memory changes, approvals, keys, IP alerts, and role changes.
      </p>
      {query.isLoading ? <p className="text-sm text-zinc-500">Loading…</p> : null}
      {query.isError ? <p className="text-sm text-red-600">Failed to load audit log.</p> : null}
      <div className="overflow-x-auto rounded border border-zinc-200 dark:border-zinc-800">
        <table className="w-full min-w-[640px] text-left text-sm">
          <thead className="bg-zinc-50 dark:bg-zinc-900">
            <tr>
              <th className="p-2">Time</th>
              <th className="p-2">Actor</th>
              <th className="p-2">Action</th>
              <th className="p-2">Detail</th>
            </tr>
          </thead>
          <tbody>
            {events.length === 0 ? (
              <tr>
                <td colSpan={4} className="p-6 text-center text-zinc-500">
                  No events returned.
                </td>
              </tr>
            ) : (
              events.map((ev, i) => (
                <tr key={i} className="border-t border-zinc-200 dark:border-zinc-800">
                  <td className="p-2 font-mono text-xs">{JSON.stringify(ev)}</td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
