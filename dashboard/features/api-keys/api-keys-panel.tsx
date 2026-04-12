"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { z } from "zod";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { apiFetch } from "@/lib/api";

const keysSchema = z.object({
  keys: z.array(
    z.object({
      id: z.string().uuid(),
      keyPrefix: z.string(),
      label: z.string(),
      lastUsedAt: z.string().nullable(),
      createdAt: z.string(),
    }),
  ),
});

export function ApiKeysPanel() {
  const qc = useQueryClient();
  const [label, setLabel] = useState("");
  const [modal, setModal] = useState<{ key: string; label: string } | null>(null);

  const list = useQuery({
    queryKey: ["api-keys"],
    queryFn: async () => {
      const res = await apiFetch("/api/v1/auth/keys");
      if (!res.ok) throw new Error(await res.text());
      const json: unknown = await res.json();
      return keysSchema.parse(json).keys;
    },
  });

  const create = useMutation({
    mutationFn: async () => {
      const res = await apiFetch("/api/v1/auth/keys", {
        method: "POST",
        body: JSON.stringify({ label: label || "Unlabeled", keyType: "dev" }),
      });
      if (!res.ok) throw new Error(await res.text());
      const json: unknown = await res.json();
      const p = z.object({ key: z.string(), label: z.string() }).safeParse(json);
      if (!p.success) throw new Error("Unexpected create response");
      return p.data;
    },
    onSuccess: (data) => {
      setModal({ key: data.key, label: data.label });
      setLabel("");
      void qc.invalidateQueries({ queryKey: ["api-keys"] });
    },
  });

  const revoke = useMutation({
    mutationFn: async (id: string) => {
      if (!confirm("Revoke this key? This takes effect immediately.")) {
        return;
      }
      const res = await apiFetch(`/api/v1/auth/keys/${id}`, { method: "DELETE" });
      if (!res.ok) throw new Error(await res.text());
    },
    onSuccess: () => void qc.invalidateQueries({ queryKey: ["api-keys"] }),
  });

  return (
    <div className="space-y-8">
      <div className="rounded-xl border border-zinc-200 p-4 dark:border-zinc-800">
        <h2 className="font-medium text-zinc-900 dark:text-zinc-50">Generate new key</h2>
        <div className="mt-3 max-w-md">
          <Label htmlFor="kl">Label</Label>
          <Input
            id="kl"
            placeholder="Cursor on MacBook Pro"
            value={label}
            onChange={(e) => setLabel(e.target.value)}
          />
        </div>
        <Button type="button" className="mt-3" onClick={() => void create.mutate()} disabled={create.isPending}>
          {create.isPending ? "Creating…" : "Generate new key"}
        </Button>
        {create.isError ? <p className="mt-2 text-sm text-red-600">{(create.error as Error).message}</p> : null}
      </div>

      {modal ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="max-w-lg rounded-xl bg-white p-6 shadow-xl dark:bg-zinc-900">
            <h3 className="text-lg font-semibold text-zinc-900 dark:text-zinc-50">Save your API key</h3>
            <p className="mt-2 text-sm font-medium text-red-600">This key will not be shown again. Save it now.</p>
            <pre className="mt-4 overflow-x-auto rounded bg-zinc-100 p-3 text-xs dark:bg-zinc-950">{modal.key}</pre>
            <Button
              type="button"
              className="mt-4"
              onClick={() => {
                void navigator.clipboard.writeText(modal.key);
              }}
            >
              Copy key
            </Button>
            <div className="mt-4 space-y-2 text-sm text-zinc-600 dark:text-zinc-400">
              <p>
                <strong>CMM Agent:</strong> paste into <code className="rounded bg-zinc-100 px-1 dark:bg-zinc-800">~/.cmm/config.yaml</code>
              </p>
              <p>
                <strong>Cursor MCP:</strong> paste into <code className="rounded bg-zinc-100 px-1 dark:bg-zinc-800">~/.cursor/mcp.json</code> as{" "}
                <code className="rounded bg-zinc-100 px-1 dark:bg-zinc-800">Bearer</code> token.
              </p>
            </div>
            <Button type="button" variant="secondary" className="mt-4" onClick={() => setModal(null)}>
              Done
            </Button>
          </div>
        </div>
      ) : null}

      <div>
        <h2 className="font-medium text-zinc-900 dark:text-zinc-50">Your keys</h2>
        {list.isLoading ? <p className="mt-2 text-sm text-zinc-500">Loading…</p> : null}
        {list.data && list.data.length === 0 ? (
          <p className="mt-2 text-sm text-zinc-500">No keys yet.</p>
        ) : (
          <ul className="mt-4 divide-y divide-zinc-200 dark:divide-zinc-800">
            {list.data?.map((k) => (
              <li key={k.id} className="flex flex-wrap items-center justify-between gap-2 py-3 text-sm">
                <div>
                  <div className="font-mono text-zinc-900 dark:text-zinc-100">{k.keyPrefix}…</div>
                  <div className="text-zinc-500">{k.label}</div>
                  <div className="text-xs text-zinc-400">
                    Created {new Date(k.createdAt).toLocaleString()}
                    {k.lastUsedAt ? ` · Last used ${new Date(k.lastUsedAt).toLocaleString()}` : ""}
                  </div>
                </div>
                <Button type="button" variant="danger" onClick={() => void revoke.mutate(k.id)}>
                  Revoke
                </Button>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
