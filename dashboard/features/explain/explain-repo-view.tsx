"use client";

import { useMutation } from "@tanstack/react-query";
import { useMemo, useState } from "react";
import { z } from "zod";
import { Button } from "@/components/ui/button";
import { apiFetch } from "@/lib/api";

const explainSchema = z.object({
  projectId: z.string().uuid(),
  stub: z.boolean(),
  architecture: z.string(),
  keyDecisions: z.array(z.string()),
  pitfalls: z.array(z.string()),
  serviceInteractions: z.array(z.string()),
  message: z.string(),
});

export function ExplainRepoView({ projectId }: { projectId: string }) {
  const [exported, setExported] = useState<string | null>(null);

  const generate = useMutation({
    mutationFn: async () => {
      const res = await apiFetch(`/api/v1/projects/${projectId}/explain`, {
        method: "POST",
        body: JSON.stringify({ regenerate: true }),
      });
      if (!res.ok) throw new Error(await res.text());
      const json: unknown = await res.json();
      return explainSchema.parse(json);
    },
  });

  const data = generate.data;
  const generatedAt = useMemo(() => new Date(), []);

  const md = useMemo(() => {
    if (!data) return "";
    return [
      "## Architecture Summary",
      data.architecture || "_Pending._",
      "",
      "## Key Decisions",
      ...data.keyDecisions.map((d) => `- ${d}`),
      "",
      "## Known Pitfalls",
      ...data.pitfalls.map((d) => `- ${d}`),
      "",
      "## Getting Started Checklist",
      "- Install dependencies",
      "- Configure environment",
      "",
      "## Service Interactions",
      ...data.serviceInteractions.map((d) => `- ${d}`),
    ].join("\n");
  }, [data]);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center gap-4">
        <Button type="button" onClick={() => void generate.mutate()} disabled={generate.isPending}>
          {generate.isPending ? "Generating…" : "Generate onboarding doc"}
        </Button>
        <Button
          type="button"
          variant="secondary"
          onClick={() => {
            setExported(md);
            void navigator.clipboard.writeText(md);
          }}
          disabled={!md}
        >
          Export as Markdown
        </Button>
      </div>
      <p className="text-sm text-zinc-500">
        Freshness: generated {generatedAt.toLocaleDateString()} · memory count since then requires backend metadata;
        regenerate if the memory bank has grown significantly.
      </p>
      {data?.stub ? (
        <p className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900 dark:border-amber-900 dark:bg-amber-950/40 dark:text-amber-100">
          {data.message}
        </p>
      ) : null}
      {generate.isError ? <p className="text-sm text-red-600">{(generate.error as Error).message}</p> : null}
      {data ? (
        <div className="space-y-8 max-w-3xl">
          <section>
            <h2 className="text-lg font-semibold text-zinc-900 dark:text-zinc-50">Architecture Summary</h2>
            <p className="mt-2 whitespace-pre-wrap text-zinc-700 dark:text-zinc-300">{data.architecture || "—"}</p>
          </section>
          <section>
            <h2 className="text-lg font-semibold text-zinc-900 dark:text-zinc-50">Key Decisions</h2>
            <ul className="mt-2 list-inside list-disc text-zinc-700 dark:text-zinc-300">
              {data.keyDecisions.map((d) => (
                <li key={d}>{d}</li>
              ))}
            </ul>
          </section>
          <section>
            <h2 className="text-lg font-semibold text-zinc-900 dark:text-zinc-50">Known Pitfalls</h2>
            <ul className="mt-2 list-inside list-disc text-zinc-700 dark:text-zinc-300">
              {data.pitfalls.map((d) => (
                <li key={d}>{d}</li>
              ))}
            </ul>
          </section>
          <section>
            <h2 className="text-lg font-semibold text-zinc-900 dark:text-zinc-50">Getting Started Checklist</h2>
            <ol className="mt-2 list-inside list-decimal text-zinc-700 dark:text-zinc-300">
              <li>Install dependencies and run migrations.</li>
              <li>Copy environment from `.env.example`.</li>
              <li>Review cross-service dependencies in the org graph.</li>
            </ol>
          </section>
          <section>
            <h2 className="text-lg font-semibold text-zinc-900 dark:text-zinc-50">Service Interactions</h2>
            <ul className="mt-2 list-inside list-disc text-zinc-700 dark:text-zinc-300">
              {data.serviceInteractions.map((d) => (
                <li key={d}>{d}</li>
              ))}
            </ul>
          </section>
        </div>
      ) : (
        <p className="text-sm text-zinc-500">Generate a structured onboarding summary from approved memory.</p>
      )}
      {exported ? (
        <details>
          <summary className="cursor-pointer text-sm text-zinc-600">Markdown copied to clipboard — preview</summary>
          <pre className="mt-2 max-h-64 overflow-auto rounded bg-zinc-100 p-3 text-xs dark:bg-zinc-900">{exported}</pre>
        </details>
      ) : null}
    </div>
  );
}
