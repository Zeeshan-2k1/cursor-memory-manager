import { prisma } from "../../lib/prisma.js";

/**
 * Projects the user may see: direct membership, org admin coverage, or super admin (all projects).
 */
export async function listProjectsForUser(userId: string) {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: { isSuperAdmin: true },
  });
  if (!user) return [];

  if (user.isSuperAdmin) {
    return prisma.project.findMany({ orderBy: { name: "asc" } });
  }

  const memberships = await prisma.projectMembership.findMany({
    where: { userId },
    select: { projectId: true },
  });
  const orgs = await prisma.organizationMember.findMany({
    where: { userId, role: "ADMIN" },
    select: { organizationId: true },
  });
  const orgIds = orgs.map((o) => o.organizationId);
  const fromOrg =
    orgIds.length > 0
      ? await prisma.project.findMany({
          where: { organizationId: { in: orgIds } },
          select: { id: true },
        })
      : [];
  const ids = new Set([
    ...memberships.map((m) => m.projectId),
    ...fromOrg.map((p) => p.id),
  ]);
  if (ids.size === 0) return [];

  return prisma.project.findMany({
    where: { id: { in: [...ids] } },
    orderBy: { name: "asc" },
  });
}
