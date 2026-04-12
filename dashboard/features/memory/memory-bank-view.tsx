"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import Link from "next/link";
import { useMemo, useState } from "react";
import { z } from "zod";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { agingStateFromScore } from "@/lib/aging";
import { apiFetch } from "@/lib/api";
import { isManagerOrAbove } from "@/lib/roles";
import type { ProjectRole } from "@/lib/roles";
import { cn } from "@/lib/utils";

const memoryEntrySchema = z.object({
  id: z.string().uuid(),
  type: z.string(),
  title: z.string(),
  body: z.string(),
  tags: z.array(z.string()),
  createdAt: z.string(),
  updatedAt: z.string(),
  lastAccessedAt: z.string(),
  accessCount: z.number(),
  agingScore: z.number(),
  status: z.string(),
});

const listSchema = z.object({
  entries: z.array(memoryEntrySchema),
});

type MemoryEntry = z.infer<typeof memoryEntrySchema>;

function agingLabel(score: number): string {
  const s = agingStateFromScore(score);
  if (s === "fresh") return "Fresh";
  if (s === "aging") return "Aging";
  if (s === "stale") return "Stale";
  return "Aged out";
}

export function MemoryBankView({
  projectId,
  membershipRole,
  isSuperAdmin,
}: {
  projectId: string;
  membershipRole: ProjectRole | null;
  isSuperAdmin: boolean;
}) {
  const manager = isManagerOrAbove(membershipRole, isSuperAdmin);
  const qc = useQueryClient();
  const [typeFilter, setTypeFilter] = useState<string>("");
  const [agingFilter, setAgingFilter] = useState<string>("");
  const [tagFilter, setTagFilter] = useState("");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");

  const query = useQuery({
    queryKey: ["memory", projectId],
    queryFn: async () => {
      const res = await apiFetch(`/api/v1/projects/${projectId}/memory`);
      if (!res.ok) throw new Error(await res.text());
      const json: unknown = await res.json();
      return listSchema.parse(json).entries;
    },
  });

  const filtered = useMemo(() => {
    let rows = query.data ?? [];
    if (typeFilter) {
      rows = rows.filter((e) => e.type === typeFilter);
    }
    if (agingFilter) {
      rows = rows.filter(
        (e) => agingStateFromScore(e.agingScore) === agingFilter,
      );
    }
    if (tagFilter.trim()) {
      const t = tagFilter.trim().toLowerCase();
      rows = rows.filter((e) =>
        e.tags.some((x) => x.toLowerCase().includes(t)),
      );
    }
    if (from) {
      const d = new Date(from);
      rows = rows.filter((e) => new Date(e.updatedAt) >= d);
    }
    if (to) {
      const d = new Date(to);
      rows = rows.filter((e) => new Date(e.updatedAt) <= d);
    }
    return rows;
  }, [query.data, typeFilter, agingFilter, tagFilter, from, to]);

  const retire = useMutation({
    mutationFn: async (id: string) => {
      const res = await apiFetch(`/api/v1/memory/${id}`, { method: "DELETE" });
      if (!res.ok) throw new Error(await res.text());
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ["memory", projectId] }),
  });

  const refreshAging = useMutation({
    mutationFn: async (id: string) => {
      const res = await apiFetch(`/api/v1/memory/${id}/refresh`, {
        method: "PUT",
      });
      if (!res.ok) throw new Error(await res.text());
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ["memory", projectId] }),
  });

  if (query.isLoading) {
    return <p className="text-sm text-zinc-500">Loading memory…</p>;
  }
  if (query.isError) {
    return <p className="text-sm text-red-600">Failed to load memory.</p>;
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap gap-3 rounded-lg border border-zinc-200 bg-zinc-50 p-4 dark:border-zinc-800 dark:bg-zinc-900/50">
        <div>
          <Label>Type</Label>
          <select
            className="mt-1 rounded-lg border border-zinc-300 bg-white px-2 py-2 text-sm dark:border-zinc-600 dark:bg-zinc-950"
            value={typeFilter}
            onChange={(e) => setTypeFilter(e.target.value)}
          >
            <option value="">All</option>
            {[
              "architecture",
              "decision",
              "pattern",
              "gotcha",
              "constraint",
              "progress",
              "breaking_change",
            ].map((t) => (
              <option key={t} value={t}>
                {t}
              </option>
            ))}
          </select>
        </div>
        <div>
          <Label>Aging</Label>
          <select
            className="mt-1 rounded-lg border border-zinc-300 bg-white px-2 py-2 text-sm dark:border-zinc-600 dark:bg-zinc-950"
            value={agingFilter}
            onChange={(e) => setAgingFilter(e.target.value)}
          >
            <option value="">All</option>
            <option value="fresh">Fresh</option>
            <option value="aging">Aging</option>
            <option value="stale">Stale</option>
            <option value="aged-out">Aged out</option>
          </select>
        </div>
        <div>
          <Label>Tag contains</Label>
          <Input
            className="mt-1"
            value={tagFilter}
            onChange={(e) => setTagFilter(e.target.value)}
          />
        </div>
        <div>
          <Label>Updated from</Label>
          <Input
            className="mt-1"
            type="date"
            value={from}
            onChange={(e) => setFrom(e.target.value)}
          />
        </div>
        <div>
          <Label>Updated to</Label>
          <Input
            className="mt-1"
            type="date"
            value={to}
            onChange={(e) => setTo(e.target.value)}
          />
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {filtered.length === 0 ? (
          <p className="text-sm text-zinc-500">No entries match filters.</p>
        ) : (
          filtered.map((e) => (
            <MemoryCard
              key={e.id}
              projectId={projectId}
              entry={e}
              manager={manager}
              onRetire={() => retire.mutate(e.id)}
              onRefresh={() => refreshAging.mutate(e.id)}
            />
          ))
        )}
      </div>
    </div>
  );
}

function MemoryCard({
  projectId,
  entry,
  manager,
  onRetire,
  onRefresh,
}: {
  projectId: string;
  entry: MemoryEntry;
  manager: boolean;
  onRetire: () => void;
  onRefresh: () => void;
}) {
  const [open, setOpen] = useState(false);
  const state = agingStateFromScore(entry.agingScore);
  return (
    <article className="flex flex-col rounded-xl border border-zinc-200 bg-white p-4 shadow-sm dark:border-zinc-800 dark:bg-zinc-900">
      <div className="flex items-start justify-between gap-2">
        <span className="rounded bg-zinc-100 px-2 py-0.5 text-xs font-medium uppercase text-zinc-700 dark:bg-zinc-800 dark:text-zinc-300">
          {entry.type}
        </span>
        <span
          className={cn(
            "text-xs font-medium",
            state === "fresh" && "text-emerald-600",
            state === "aging" && "text-amber-600",
            (state === "stale" || state === "aged-out") && "text-red-600",
          )}
        >
          {agingLabel(entry.agingScore)}
        </span>
      </div>
      <h3 className="mt-2 font-medium text-zinc-900 dark:text-zinc-100">
        {entry.title}
      </h3>
      <p
        className={cn(
          "mt-1 text-sm text-zinc-600 dark:text-zinc-400",
          !open && "line-clamp-3",
        )}
      >
        {entry.body}
      </p>
      <button
        type="button"
        className="mt-1 self-start text-xs text-zinc-500 underline"
        onClick={() => setOpen(!open)}
      >
        {open ? "Show less" : "View full entry"}
      </button>
      <div className="mt-2 flex flex-wrap gap-1">
        {entry.tags.map((t) => (
          <span
            key={t}
            className="rounded bg-zinc-100 px-1.5 py-0.5 text-xs text-zinc-600 dark:bg-zinc-800 dark:text-zinc-400"
          >
            {t}
          </span>
        ))}
      </div>
      <p className="mt-2 text-xs text-zinc-500">
        Access count: {entry.accessCount}
      </p>
      <div className="mt-3 flex flex-wrap gap-2">
        {manager ? (
          <>
            <Link
              href={`/projects/${projectId}/memory/${entry.id}/edit`}
              className="text-sm text-zinc-900 underline dark:text-zinc-100"
            >
              Edit
            </Link>
            <button
              type="button"
              className="text-sm text-amber-700 underline"
              onClick={onRefresh}
            >
              Refresh aging
            </button>
            <button
              type="button"
              className="text-sm text-red-600 underline"
              onClick={onRetire}
            >
              Retire
            </button>
          </>
        ) : null}
      </div>
    </article>
  );
}
