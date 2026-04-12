import type { ProjectRole } from "../lib/prisma-types.js";
import { prisma } from "../lib/prisma.js";

const projectRoleOrder: Record<ProjectRole, number> = {
  VIEWER: 0,
  DEVELOPER: 1,
  MANAGER: 2,
};

export function projectRoleAtLeast(role: ProjectRole, min: ProjectRole): boolean {
  return projectRoleOrder[role] >= projectRoleOrder[min];
}

/**
 * Returns true if the user may access the project (viewer or higher, or org admin, or super admin).
 */
export async function userCanAccessProject(userId: string, projectId: string): Promise<boolean> {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: { isSuperAdmin: true },
  });
  if (!user) return false;
  if (user.isSuperAdmin) return true;

  const project = await prisma.project.findUnique({
    where: { id: projectId },
    select: { organizationId: true },
  });
  if (!project) return false;

  const orgAdmin = await prisma.organizationMember.findFirst({
    where: { userId, organizationId: project.organizationId, role: "ADMIN" },
  });
  if (orgAdmin) return true;

  const m = await prisma.projectMembership.findUnique({
    where: { userId_projectId: { userId, projectId } },
  });
  return !!m;
}

export async function getProjectMembershipRole(
  userId: string,
  projectId: string,
): Promise<ProjectRole | null> {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: { isSuperAdmin: true },
  });
  if (!user) return null;
  if (user.isSuperAdmin) return "MANAGER";

  const project = await prisma.project.findUnique({
    where: { id: projectId },
    select: { organizationId: true },
  });
  if (!project) return null;

  const orgAdmin = await prisma.organizationMember.findFirst({
    where: { userId, organizationId: project.organizationId, role: "ADMIN" },
  });
  if (orgAdmin) return "MANAGER";

  const m = await prisma.projectMembership.findUnique({
    where: { userId_projectId: { userId, projectId } },
  });
  return m?.role ?? null;
}

export async function requireProjectRole(
  userId: string,
  projectId: string,
  min: ProjectRole,
): Promise<{ ok: true; role: ProjectRole } | { ok: false; status: 403 | 404 }> {
  const role = await getProjectMembershipRole(userId, projectId);
  if (role === null) {
    const exists = await prisma.project.findUnique({ where: { id: projectId }, select: { id: true } });
    return exists ? { ok: false, status: 403 } : { ok: false, status: 404 };
  }
  if (!projectRoleAtLeast(role, min)) {
    return { ok: false, status: 403 };
  }
  return { ok: true, role };
}

export async function isOrganizationAdmin(userId: string, organizationId: string): Promise<boolean> {
  const user = await prisma.user.findUnique({ where: { id: userId }, select: { isSuperAdmin: true } });
  if (user?.isSuperAdmin) return true;
  const m = await prisma.organizationMember.findUnique({
    where: { userId_organizationId: { userId, organizationId } },
  });
  return !!m && m.role === "ADMIN";
}

/**
 * Org admin, super admin, or project MANAGER on any project in the org may create new projects.
 */
export async function canCreateProjectInOrganization(userId: string, organizationId: string): Promise<boolean> {
  if (await isOrganizationAdmin(userId, organizationId)) {
    return true;
  }
  const n = await prisma.projectMembership.count({
    where: {
      userId,
      role: "MANAGER",
      project: { organizationId },
    },
  });
  return n > 0;
}

/**
 * Organizations where the user is allowed to create projects (for dashboard dropdowns).
 */
export async function listOrganizationsWhereUserCanCreateProject(
  userId: string,
): Promise<Array<{ id: string; name: string; slug: string }>> {
  const user = await prisma.user.findUnique({ where: { id: userId }, select: { isSuperAdmin: true } });
  if (!user) {
    return [];
  }
  if (user.isSuperAdmin) {
    return prisma.organization.findMany({
      select: { id: true, name: true, slug: true },
      orderBy: { name: "asc" },
    });
  }
  const asOrgAdmin = await prisma.organizationMember.findMany({
    where: { userId, role: "ADMIN" },
    include: { organization: { select: { id: true, name: true, slug: true } } },
  });
  const fromAdmin = asOrgAdmin.map((m) => m.organization);
  const asManager = await prisma.projectMembership.findMany({
    where: { userId, role: "MANAGER" },
    include: {
      project: { select: { organization: { select: { id: true, name: true, slug: true } } } },
    },
  });
  const fromManager = asManager.map((m) => m.project.organization);
  const map = new Map<string, { id: string; name: string; slug: string }>();
  for (const o of [...fromAdmin, ...fromManager]) {
    map.set(o.id, o);
  }
  return [...map.values()].sort((a, b) => a.name.localeCompare(b.name));
}
