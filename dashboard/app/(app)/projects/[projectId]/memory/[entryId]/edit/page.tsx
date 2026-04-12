import Link from "next/link";
import { notFound } from "next/navigation";
import { auth } from "@/auth";
import { EditMemoryForm } from "@/features/memory/edit-memory-form";
import { fetchProjectContext } from "@/lib/server-api";
import { getBackendUrl } from "@/lib/server-backend";
import { isManagerOrAbove } from "@/lib/roles";
import { z } from "zod";

const entrySchema = z.object({
  entry: z.object({
    id: z.string().uuid(),
    projectId: z.string().uuid(),
    title: z.string(),
    body: z.string(),
    tags: z.array(z.string()),
  }),
});

export default async function EditMemoryPage({
  params,
}: {
  params: Promise<{ projectId: string; entryId: string }>;
}) {
  const { projectId, entryId } = await params;
  const ctx = await fetchProjectContext(projectId);
  const session = await auth();
  if (!ctx || !session?.accessToken) {
    notFound();
  }
  if (!isManagerOrAbove(ctx.membershipRole, session.user.isSuperAdmin)) {
    return (
      <p className="text-sm text-red-600">You need manager access to edit memory entries.</p>
    );
  }

  const r = await fetch(`${getBackendUrl()}/api/v1/memory/${entryId}`, {
    headers: { Authorization: `Bearer ${session.accessToken}` },
    cache: "no-store",
  });
  if (!r.ok) {
    notFound();
  }
  const json: unknown = await r.json();
  const parsed = entrySchema.safeParse(json);
  if (!parsed.success) {
    notFound();
  }
  if (parsed.data.entry.id !== entryId || parsed.data.entry.projectId !== projectId) {
    notFound();
  }

  return (
    <div className="mx-auto max-w-2xl">
      <Link href={`/projects/${projectId}/memory`} className="text-sm text-zinc-500 hover:underline">
        ← Memory bank
      </Link>
      <h2 className="mt-4 text-xl font-semibold text-zinc-900 dark:text-zinc-50">Edit memory</h2>
      <EditMemoryForm projectId={projectId} entryId={entryId} initial={parsed.data.entry} />
    </div>
  );
}
