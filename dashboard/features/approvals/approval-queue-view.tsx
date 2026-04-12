"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useCallback, useState } from "react";
import { z } from "zod";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { apiFetch } from "@/lib/api";
import { isManagerOrAbove } from "@/lib/roles";
import type { ProjectRole } from "@/lib/roles";
import { useApprovalWebSocket } from "@/hooks/use-approval-websocket";
import { highlightDiff } from "@/lib/highlight-diff";

const queuePrioritySchema = z.enum(["standard", "high", "breaking_change"]);

const itemSchema = z.object({
  id: z.string().uuid(),
  projectId: z.string().uuid(),
  priority: queuePrioritySchema,
  diff: z.string().nullable(),
  commitMessage: z.string().nullable(),
  changedFiles: z.array(z.string()),
  aiGeneratedSummary: z.string(),
  mandatoryApproval: z.boolean(),
  submittedAt: z.string(),
  memoryEntry: z.object({
    id: z.string().uuid(),
    title: z.string(),
    type: z.string(),
    body: z.string(),
  }),
});

const pendingSchema = z.object({
  items: z.array(itemSchema),
});

type Item = z.infer<typeof itemSchema>;

export function ApprovalQueueView({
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
  const [rejectReason, setRejectReason] = useState<Record<string, string>>({});
  const [diffHtml, setDiffHtml] = useState<Record<string, string>>({});

  const query = useQuery({
    queryKey: ["pending", projectId],
    queryFn: async () => {
      const res = await apiFetch(`/api/v1/projects/${projectId}/pending`);
      if (!res.ok) throw new Error(await res.text());
      const json: unknown = await res.json();
      return pendingSchema.parse(json).items;
    },
  });

  const invalidate = useCallback(() => {
    void qc.invalidateQueries({ queryKey: ["pending", projectId] });
  }, [qc, projectId]);

  useApprovalWebSocket(projectId, () => {
    invalidate();
  });

  const approve = useMutation({
    mutationFn: async ({ id, comment }: { id: string; comment?: string }) => {
      const res = await apiFetch(`/api/v1/approvals/${id}/approve`, {
        method: "PUT",
        body: JSON.stringify({ comment: comment ?? undefined }),
      });
      if (!res.ok) throw new Error(await res.text());
    },
    onMutate: async ({ id }) => {
      await qc.cancelQueries({ queryKey: ["pending", projectId] });
      const prev = qc.getQueryData<Item[]>(["pending", projectId]);
      qc.setQueryData<Item[]>(["pending", projectId], (old) => old?.filter((x) => x.id !== id) ?? []);
      return { prev };
    },
    onError: (_err, _v, ctx) => {
      if (ctx?.prev) {
        qc.setQueryData(["pending", projectId], ctx.prev);
      }
    },
    onSettled: () => invalidate(),
  });

  const reject = useMutation({
    mutationFn: async ({ id, reason }: { id: string; reason: string }) => {
      const res = await apiFetch(`/api/v1/approvals/${id}/reject`, {
        method: "PUT",
        body: JSON.stringify({ reason }),
      });
      if (!res.ok) throw new Error(await res.text());
    },
    onMutate: async ({ id }) => {
      await qc.cancelQueries({ queryKey: ["pending", projectId] });
      const prev = qc.getQueryData<Item[]>(["pending", projectId]);
      qc.setQueryData<Item[]>(["pending", projectId], (old) => old?.filter((x) => x.id !== id) ?? []);
      return { prev };
    },
    onError: (_err, _v, ctx) => {
      if (ctx?.prev) {
        qc.setQueryData(["pending", projectId], ctx.prev);
      }
    },
    onSettled: () => invalidate(),
  });

  async function loadDiff(id: string) {
    const res = await apiFetch(`/api/v1/approvals/${id}/diff`);
    if (!res.ok) return;
    const json: unknown = await res.json();
    const p = z.object({ diff: z.string() }).safeParse(json);
    if (!p.success) return;
    const html = await highlightDiff(p.data.diff);
    setDiffHtml((d) => ({ ...d, [id]: html }));
  }

  const items = query.data ?? [];
  const standardBulk = items.filter((i) => i.priority === "standard" && !i.mandatoryApproval);

  function bulkApprove() {
    for (const i of standardBulk) {
      approve.mutate({ id: i.id });
    }
  }

  if (query.isLoading) {
    return <p className="text-sm text-zinc-500">Loading queue…</p>;
  }
  if (query.isError) {
    return <p className="text-sm text-red-600">Could not load approval queue.</p>;
  }

  return (
    <div className="space-y-8">
      {manager && standardBulk.length > 1 ? (
        <div className="flex items-center justify-between rounded-lg border border-zinc-200 bg-amber-50 p-4 dark:border-zinc-800 dark:bg-amber-950/30">
          <p className="text-sm text-zinc-700 dark:text-zinc-300">
            Bulk approve {standardBulk.length} standard-priority item(s) (HIGH / BREAKING excluded).
          </p>
          <Button type="button" variant="secondary" onClick={bulkApprove}>
            Bulk approve standard
          </Button>
        </div>
      ) : null}

      {items.length === 0 ? (
        <p className="text-sm text-zinc-500">No pending approvals.</p>
      ) : (
        items.map((item) => (
          <article
            key={item.id}
            className={`rounded-xl border p-4 ${
              item.priority === "breaking_change"
                ? "border-red-300 bg-red-50 dark:border-red-900 dark:bg-red-950/40"
                : "border-zinc-200 bg-white dark:border-zinc-800 dark:bg-zinc-900"
            }`}
          >
            <div className="flex flex-wrap items-center gap-2">
              <PriorityBadge priority={item.priority} />
              <span className="text-sm text-zinc-500">{item.memoryEntry.type}</span>
            </div>
            <h3 className="mt-2 font-medium text-zinc-900 dark:text-zinc-100">{item.memoryEntry.title}</h3>
            <p className="mt-2 text-sm text-zinc-600 dark:text-zinc-400">{item.aiGeneratedSummary}</p>
            {item.aiGeneratedSummary.includes("supersession") || item.aiGeneratedSummary.includes("Supersession") ? (
              <p className="mt-2 text-sm font-medium text-amber-800 dark:text-amber-200">
                Supersession warning: possible overlap with existing approved memory.
              </p>
            ) : null}
            {item.mandatoryApproval && item.priority === "breaking_change" ? (
              <p className="mt-2 text-sm font-medium text-red-800 dark:text-red-200">
                Cross-service / breaking impact may apply — review carefully before approval.
              </p>
            ) : null}
            <div className="mt-2 text-sm">
              <span className="font-medium">Changed files:</span>{" "}
              {item.changedFiles.length ? item.changedFiles.join(", ") : "—"}
            </div>
            <div className="mt-4">
              <Button type="button" variant="secondary" className="text-xs" onClick={() => loadDiff(item.id)}>
                Load diff view
              </Button>
              {diffHtml[item.id] ? (
                <div
                  className="mt-2 max-h-96 overflow-auto rounded border border-zinc-200 bg-zinc-950 p-3 text-xs text-zinc-100 dark:border-zinc-700"
                  // eslint-disable-next-line react/no-danger -- trusted local highlight output
                  dangerouslySetInnerHTML={{ __html: diffHtml[item.id] ?? "" }}
                />
              ) : null}
            </div>
            {manager ? (
              <div className="mt-4 flex flex-col gap-3 border-t border-zinc-200 pt-4 dark:border-zinc-800 sm:flex-row sm:items-end">
                <div className="flex-1">
                  <Label htmlFor={`reject-${item.id}`}>Reject reason {item.priority === "breaking_change" ? "(required)" : ""}</Label>
                  <Input
                    id={`reject-${item.id}`}
                    value={rejectReason[item.id] ?? ""}
                    onChange={(e) => setRejectReason((r) => ({ ...r, [item.id]: e.target.value }))}
                    placeholder="Explain rejection"
                  />
                </div>
                <div className="flex gap-2">
                  <Button
                    type="button"
                    variant="primary"
                    onClick={() => approve.mutate({ id: item.id })}
                    disabled={approve.isPending}
                  >
                    Approve
                  </Button>
                  <Button
                    type="button"
                    variant="danger"
                    onClick={() => {
                      const reason = rejectReason[item.id]?.trim() ?? "";
                      if (item.priority === "breaking_change" && reason.length < 8) {
                        alert("Breaking changes require a detailed rejection reason.");
                        return;
                      }
                      if (!reason) {
                        alert("Rejection reason is required.");
                        return;
                      }
                      reject.mutate({ id: item.id, reason });
                    }}
                    disabled={reject.isPending}
                  >
                    Reject
                  </Button>
                </div>
              </div>
            ) : (
              <p className="mt-4 text-sm text-zinc-500">Manager role required to approve or reject.</p>
            )}
          </article>
        ))
      )}
    </div>
  );
}

function PriorityBadge({ priority }: { priority: z.infer<typeof queuePrioritySchema> }) {
  if (priority === "breaking_change") {
    return <span className="rounded bg-red-600 px-2 py-1 text-xs font-bold uppercase text-white">Breaking change</span>;
  }
  if (priority === "high") {
    return <span className="rounded bg-amber-500 px-2 py-1 text-xs font-bold uppercase text-white">High</span>;
  }
  return <span className="rounded bg-zinc-200 px-2 py-1 text-xs font-semibold uppercase text-zinc-800 dark:bg-zinc-700 dark:text-zinc-100">Standard</span>;
}
