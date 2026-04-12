import { auth } from "@/auth";
import { MemoryBankView } from "@/features/memory/memory-bank-view";
import { fetchProjectContext } from "@/lib/server-api";

export default async function MemoryPage({ params }: { params: Promise<{ projectId: string }> }) {
  const { projectId } = await params;
  const ctx = await fetchProjectContext(projectId);
  const session = await auth();
  if (!ctx || !session?.user) {
    return null;
  }

  return (
    <div>
      <h2 className="text-xl font-semibold text-zinc-900 dark:text-zinc-50">Memory bank</h2>
      <p className="mt-1 text-sm text-zinc-500">Approved and pending entries for this project.</p>
      <div className="mt-6">
        <MemoryBankView
          projectId={projectId}
          membershipRole={ctx.membershipRole}
          isSuperAdmin={session.user.isSuperAdmin}
        />
      </div>
    </div>
  );
}
