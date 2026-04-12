"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { apiFetch } from "@/lib/api";

const schema = z.object({
  title: z.string().min(1),
  body: z.string().min(1),
  tags: z.string(),
});

type Form = z.infer<typeof schema>;

export function EditMemoryForm({
  projectId,
  entryId,
  initial,
}: {
  projectId: string;
  entryId: string;
  initial: { title: string; body: string; tags: string[] };
}) {
  const router = useRouter();
  const {
    register,
    handleSubmit,
    formState: { isSubmitting },
  } = useForm<Form>({
    resolver: zodResolver(schema),
    defaultValues: {
      title: initial.title,
      body: initial.body,
      tags: initial.tags.join(", "),
    },
  });

  async function onSubmit(data: Form) {
    const tags = data.tags
      .split(",")
      .map((t) => t.trim())
      .filter(Boolean);
    const res = await apiFetch(`/api/v1/memory/${entryId}`, {
      method: "PUT",
      body: JSON.stringify({
        title: data.title,
        body: data.body,
        tags,
      }),
    });
    if (!res.ok) {
      alert(await res.text());
      return;
    }
    router.push(`/projects/${projectId}/memory`);
    router.refresh();
  }

  return (
    <form className="mt-6 space-y-4" onSubmit={handleSubmit(onSubmit)}>
      <div>
        <Label htmlFor="title">Title</Label>
        <Input id="title" {...register("title")} />
      </div>
      <div>
        <Label htmlFor="body">Body</Label>
        <textarea
          id="body"
          className="min-h-[200px] w-full rounded-lg border border-zinc-300 bg-white px-3 py-2 text-sm dark:border-zinc-600 dark:bg-zinc-950"
          {...register("body")}
        />
      </div>
      <div>
        <Label htmlFor="tags">Tags (comma-separated)</Label>
        <Input id="tags" {...register("tags")} />
      </div>
      <Button type="submit" disabled={isSubmitting}>
        {isSubmitting ? "Saving…" : "Save"}
      </Button>
    </form>
  );
}
