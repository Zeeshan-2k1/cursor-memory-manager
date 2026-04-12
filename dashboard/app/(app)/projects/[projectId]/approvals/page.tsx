import { auth } from "@/auth";
import { ApprovalQueueView } from "@/features/approvals/approval-queue-view";
import { fetchProjectContext } from "@/lib/server-api";

export default async function ApprovalsPage({ params }: { params: Promise<{ projectId: string }> }) {
  const { projectId } = await params;
  const ctx = await fetchProjectContext(projectId);
  const session = await auth();
  if (!ctx || !session?.user) {
    return null;
  }

  return (
    <div>
      <h2 className="text-xl font-semibold text-zinc-900 dark:text-zinc-50">Approval queue</h2>
      <p className="mt-1 text-sm text-zinc-500">Review ingested changes before they become retrieval context.</p>
      <div className="mt-6">
        <ApprovalQueueView
          projectId={projectId}
          membershipRole={ctx.membershipRole}
          isSuperAdmin={session.user.isSuperAdmin}
        />
      </div>
    </div>
  );
}
