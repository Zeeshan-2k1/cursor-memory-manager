"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { zodResolver } from "@hookform/resolvers/zod";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { apiFetch } from "@/lib/api";

const sourceSchema = z.object({
  name: z.string().min(1),
  type: z.enum(["link", "document", "note"]),
  url: z.string().url().optional().or(z.literal("")),
  content: z.string().optional(),
});

type Form = z.infer<typeof sourceSchema>;

export function SourcesView({ projectId }: { projectId: string }) {
  const qc = useQueryClient();
  const list = useQuery({
    queryKey: ["sources", projectId],
    queryFn: async () => {
      const res = await apiFetch(`/api/v1/projects/${projectId}/sources`);
      if (!res.ok) throw new Error(await res.text());
      return (await res.json()) as { sources: unknown[] };
    },
  });

  const create = useMutation({
    mutationFn: async (data: Form) => {
      const body: Record<string, unknown> = {
        projectId,
        name: data.name,
        type: data.type === "document" ? "document" : data.type === "note" ? "note" : "link",
        url: data.url || undefined,
      };
      if (data.type === "note" && data.content) {
        Object.assign(body, { note: data.content });
      }
      const res = await apiFetch("/api/v1/sources", {
        method: "POST",
        body: JSON.stringify(body),
      });
      const json: unknown = await res.json().catch(() => ({}));
      if (res.status === 501) {
        return { stub: true, json };
      }
      if (!res.ok) {
        throw new Error(JSON.stringify(json));
      }
      return { stub: false, json };
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ["sources", projectId] }),
  });

  const {
    register,
    handleSubmit,
    watch,
    formState: { isSubmitting },
  } = useForm<Form>({
    resolver: zodResolver(sourceSchema),
    defaultValues: { type: "link", name: "", url: "", content: "" },
  });
  const typ = watch("type");

  return (
    <div className="grid gap-8 lg:grid-cols-2">
      <div>
        <h3 className="font-medium text-zinc-900 dark:text-zinc-50">Sources</h3>
        {list.isLoading ? <p className="mt-2 text-sm text-zinc-500">Loading…</p> : null}
        {list.data?.sources?.length === 0 ? (
          <p className="mt-2 text-sm text-zinc-500">No sources yet. Submitted sources join the approval queue before becoming active.</p>
        ) : (
          <ul className="mt-2 space-y-2">
            {(list.data?.sources as { name?: string; status?: string }[])?.map((s, i) => (
              <li key={i} className="rounded border border-zinc-200 p-3 text-sm dark:border-zinc-800">
                {s.name ?? "Source"}
              </li>
            ))}
          </ul>
        )}
      </div>
      <div className="rounded-xl border border-zinc-200 p-4 dark:border-zinc-800">
        <h3 className="font-medium text-zinc-900 dark:text-zinc-50">Add source</h3>
        <form
          className="mt-4 space-y-3"
          onSubmit={handleSubmit((data) => {
            void create.mutateAsync(data);
          })}
        >
          <div>
            <Label>Type</Label>
            <select className="mt-1 w-full rounded-lg border border-zinc-300 bg-white px-2 py-2 text-sm dark:border-zinc-600 dark:bg-zinc-950" {...register("type")}>
              <option value="link">Link</option>
              <option value="document">Document</option>
              <option value="note">Note</option>
            </select>
          </div>
          <div>
            <Label>Name</Label>
            <Input {...register("name")} />
          </div>
          {typ === "link" || typ === "document" ? (
            <div>
              <Label>URL</Label>
              <Input type="url" {...register("url")} />
            </div>
          ) : (
            <div>
              <Label>Content</Label>
              <textarea className="min-h-[120px] w-full rounded-lg border border-zinc-300 px-2 py-2 text-sm dark:border-zinc-600 dark:bg-zinc-950" {...register("content")} />
            </div>
          )}
          {create.isSuccess && (create.data as { stub?: boolean })?.stub ? (
            <p className="text-sm text-amber-800 dark:text-amber-200">
              Backend sources ingestion returns 501 in this build — form is wired for when the API is enabled.
            </p>
          ) : null}
          <Button type="submit" disabled={isSubmitting}>
            Submit for approval
          </Button>
        </form>
      </div>
    </div>
  );
}
