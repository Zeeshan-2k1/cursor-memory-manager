import { auth } from "@/auth";
import { AuditLogView } from "@/features/audit/audit-log-view";
import { fetchProjectContext } from "@/lib/server-api";
import { isManagerOrAbove } from "@/lib/roles";

export default async function AuditPage({ params }: { params: Promise<{ projectId: string }> }) {
  const { projectId } = await params;
  const ctx = await fetchProjectContext(projectId);
  const session = await auth();
  if (!ctx || !session?.user) {
    return null;
  }
  if (!isManagerOrAbove(ctx.membershipRole, session.user.isSuperAdmin)) {
    return <p className="text-sm text-red-600">Manager access required.</p>;
  }

  return (
    <div>
      <h2 className="text-xl font-semibold text-zinc-900 dark:text-zinc-50">Audit log</h2>
      <p className="mt-1 text-sm text-zinc-500">Filterable event stream (manager/admin).</p>
      <div className="mt-6">
        <AuditLogView projectId={projectId} />
      </div>
    </div>
  );
}
