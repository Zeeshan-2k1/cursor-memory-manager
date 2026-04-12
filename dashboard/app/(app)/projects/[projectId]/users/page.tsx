import { auth } from "@/auth";
import { UsersManagement } from "@/features/users/users-management";
import { fetchProjectContext } from "@/lib/server-api";
import { isManagerOrAbove } from "@/lib/roles";

export default async function UsersPage({ params }: { params: Promise<{ projectId: string }> }) {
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
      <h2 className="text-xl font-semibold text-zinc-900 dark:text-zinc-50">User management</h2>
      <p className="mt-1 text-sm text-zinc-500">Invite users and manage roles (manager/admin).</p>
      <div className="mt-6">
        <UsersManagement projectId={projectId} />
      </div>
    </div>
  );
}
