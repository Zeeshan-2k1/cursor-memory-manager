import { auth } from "@/auth";
import { getBackendUrl } from "@/lib/server-backend";
import { z } from "zod";

const projectRoleSchema = z.enum(["VIEWER", "DEVELOPER", "MANAGER"]);

const projectResponseSchema = z.object({
  project: z.object({
    id: z.string().uuid(),
    name: z.string(),
    organizationId: z.string().uuid(),
    slug: z.string(),
  }),
  membershipRole: projectRoleSchema.nullable(),
});

export type ProjectContext = z.infer<typeof projectResponseSchema>;

export async function fetchProjectContext(projectId: string): Promise<ProjectContext | null> {
  const session = await auth();
  if (!session?.accessToken) {
    return null;
  }
  const r = await fetch(`${getBackendUrl()}/api/v1/projects/${projectId}`, {
    headers: { Authorization: `Bearer ${session.accessToken}` },
    cache: "no-store",
  });
  if (!r.ok) {
    return null;
  }
  const json: unknown = await r.json();
  const parsed = projectResponseSchema.safeParse(json);
  return parsed.success ? parsed.data : null;
}

const projectsListSchema = z.object({
  projects: z.array(
    z.object({
      id: z.string().uuid(),
      name: z.string(),
      organizationId: z.string().uuid(),
      slug: z.string(),
    }),
  ),
});

export async function fetchProjectsList(): Promise<z.infer<typeof projectsListSchema>["projects"]> {
  const session = await auth();
  if (!session?.accessToken) {
    return [];
  }
  const r = await fetch(`${getBackendUrl()}/api/v1/projects`, {
    headers: { Authorization: `Bearer ${session.accessToken}` },
    cache: "no-store",
  });
  if (!r.ok) {
    return [];
  }
  const json: unknown = await r.json();
  const parsed = projectsListSchema.safeParse(json);
  return parsed.success ? parsed.data.projects : [];
}

const meSchema = z.object({
  user: z.object({
    id: z.string().uuid(),
    email: z.string().email(),
    isSuperAdmin: z.boolean(),
  }),
  creatableOrganizations: z
    .array(
      z.object({
        id: z.string().uuid(),
        name: z.string(),
        slug: z.string(),
      }),
    )
    .optional(),
});

export type MeContext = z.infer<typeof meSchema>;

export async function fetchMe(): Promise<MeContext | null> {
  const session = await auth();
  if (!session?.accessToken) {
    return null;
  }
  const r = await fetch(`${getBackendUrl()}/api/v1/auth/me`, {
    headers: { Authorization: `Bearer ${session.accessToken}` },
    cache: "no-store",
  });
  if (!r.ok) {
    return null;
  }
  const json: unknown = await r.json();
  const parsed = meSchema.safeParse(json);
  if (!parsed.success) {
    return null;
  }
  return {
    ...parsed.data,
    creatableOrganizations: parsed.data.creatableOrganizations ?? [],
  };
}
