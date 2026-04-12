"use client";

import {
  Background,
  Controls,
  type Edge,
  MiniMap,
  type Node,
  ReactFlow,
} from "@xyflow/react";
import "@xyflow/react/dist/style.css";
import { useCallback, useEffect, useMemo, useState } from "react";
import { z } from "zod";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { apiFetch } from "@/lib/api";

const graphSchema = z.object({
  projects: z.array(z.object({ id: z.string().uuid(), name: z.string(), slug: z.string() })),
  edges: z.array(
    z.object({
      id: z.string().uuid(),
      fromProjectId: z.string().uuid(),
      toProjectId: z.string().uuid(),
      dependencyType: z.string(),
      confirmedAt: z.string().nullable(),
      isActive: z.boolean(),
      notes: z.string().nullable(),
    }),
  ),
});

function downstreamSet(graph: z.infer<typeof graphSchema>, start: string): Set<string> {
  const adj = new Map<string, string[]>();
  for (const e of graph.edges) {
    const arr = adj.get(e.fromProjectId) ?? [];
    arr.push(e.toProjectId);
    adj.set(e.fromProjectId, arr);
  }
  const out = new Set<string>();
  const stack = [start];
  while (stack.length) {
    const id = stack.pop()!;
    for (const t of adj.get(id) ?? []) {
      if (!out.has(t)) {
        out.add(t);
        stack.push(t);
      }
    }
  }
  return out;
}

export function CrossServiceView({ orgId }: { orgId: string }) {
  const [graph, setGraph] = useState<z.infer<typeof graphSchema> | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [selected, setSelected] = useState<string | null>(null);
  const [multi, setMulti] = useState<string[]>([]);
  const [chatQ, setChatQ] = useState("");
  const [chatOut, setChatOut] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    void (async () => {
      try {
        const r = await apiFetch(`/api/v1/org/${orgId}/graph`);
        if (!r.ok) {
          setError(await r.text());
          setLoading(false);
          return;
        }
        const json: unknown = await r.json();
        const p = graphSchema.safeParse(json);
        if (!p.success || cancelled) {
          setError("Invalid graph response");
          setLoading(false);
          return;
        }
        setGraph(p.data);
      } catch (e) {
        if (!cancelled) {
          setError(e instanceof Error ? e.message : "Failed to load graph");
        }
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [orgId]);

  const { nodes, rfEdges } = useMemo(() => {
    if (!graph) {
      return { nodes: [] as Node[], rfEdges: [] as Edge[] };
    }
    const pos = new Map<string, { x: number; y: number }>();
    graph.projects.forEach((p, i) => {
      const angle = (i / Math.max(graph.projects.length, 1)) * Math.PI * 2;
      pos.set(p.id, { x: Math.cos(angle) * 220 + 250, y: Math.sin(angle) * 220 + 250 });
    });
    const highlight = selected
      ? new Set<string>([selected, ...downstreamSet(graph, selected)])
      : null;

    const nodes: Node[] = graph.projects.map((p) => ({
      id: p.id,
      position: pos.get(p.id) ?? { x: 0, y: 0 },
      data: { label: p.name },
      style: highlight?.has(p.id)
        ? { border: "2px solid #3b82f6", padding: 8, borderRadius: 8, background: "#eff6ff" }
        : { padding: 8, borderRadius: 8 },
    }));

    const rfEdges: Edge[] = graph.edges.map((e) => {
      let stroke = "#f59e0b";
      if (e.confirmedAt) {
        stroke = "#22c55e";
      }
      if (!e.isActive || (e.notes?.toLowerCase().includes("breaking") ?? false)) {
        stroke = "#ef4444";
      }
      return {
        id: e.id,
        source: e.fromProjectId,
        target: e.toProjectId,
        label: e.dependencyType,
        style: { stroke },
        markerEnd: { type: "arrowclosed", color: stroke },
      };
    });

    return { nodes, rfEdges };
  }, [graph, selected]);

  const downstream = useMemo(() => {
    if (!graph || !selected) {
      return new Set<string>();
    }
    return downstreamSet(graph, selected);
  }, [graph, selected]);

  const onNodeClick = useCallback(
    (_: unknown, node: Node) => {
      setSelected(node.id);
      setMulti((m) => (m.includes(node.id) ? m.filter((x) => x !== node.id) : [...m, node.id]));
    },
    [],
  );

  const onEdgeClick = useCallback(
    (_: unknown, edge: Edge) => {
      const e = graph?.edges.find((x) => x.id === edge.id);
      if (e) {
        alert(`Contract: ${e.dependencyType}\nNotes: ${e.notes ?? "—"}`);
      }
    },
    [graph],
  );

  async function runCrossChat() {
    if (multi.length < 1 || !chatQ.trim()) {
      return;
    }
    const r = await fetch("/api/chat/cross", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ projectIds: multi, query: chatQ.trim() }),
    });
    const json: unknown = await r.json();
    const p = z.object({ answer: z.string() }).safeParse(json);
    setChatOut(p.success ? p.data.answer : JSON.stringify(json));
  }

  if (loading) {
    return <p className="text-sm text-zinc-500">Loading org graph…</p>;
  }
  if (error) {
    return <p className="text-sm text-red-600">Could not load cross-service graph (org admin required). {error}</p>;
  }
  if (!graph) {
    return null;
  }

  return (
    <div className="grid gap-6 lg:grid-cols-3">
      <div className="h-[480px] rounded-xl border border-zinc-200 lg:col-span-2 dark:border-zinc-800">
        <ReactFlow nodes={nodes} edges={rfEdges} onNodeClick={onNodeClick} onEdgeClick={onEdgeClick} fitView>
          <Background />
          <MiniMap />
          <Controls />
        </ReactFlow>
      </div>
      <div className="space-y-4 text-sm">
        <div>
          <h3 className="font-medium text-zinc-900 dark:text-zinc-50">Impact analyser</h3>
          <p className="text-zinc-500">Click a service. Downstream services are listed below.</p>
          <p className="mt-2 text-zinc-700 dark:text-zinc-300">Selected: {selected ?? "—"}</p>
          <ul className="mt-2 max-h-40 list-inside list-disc overflow-y-auto text-zinc-600">
            {[...downstream].map((id) => {
              const name = graph.projects.find((p) => p.id === id)?.name ?? id;
              return <li key={id}>{name}</li>;
            })}
          </ul>
        </div>
        <div>
          <h3 className="font-medium text-zinc-900 dark:text-zinc-50">Cross-service chat</h3>
          <p className="text-zinc-500">Toggle multiple services (click), then run a query.</p>
          <p className="mt-1 text-xs text-zinc-500">Selected: {multi.length}</p>
          <Label htmlFor="cq">Query</Label>
          <Input id="cq" value={chatQ} onChange={(e) => setChatQ(e.target.value)} className="mt-1" />
          <Button type="button" className="mt-2" onClick={() => void runCrossChat()}>
            Query combined context
          </Button>
          {chatOut ? (
            <pre className="mt-2 max-h-48 overflow-auto whitespace-pre-wrap rounded bg-zinc-100 p-2 text-xs dark:bg-zinc-900">
              {chatOut}
            </pre>
          ) : null}
        </div>
        <p className="text-xs text-zinc-500">
          Edge colours: green = confirmed, amber = unconfirmed, red = inactive or breaking in notes.
        </p>
      </div>
    </div>
  );
}
