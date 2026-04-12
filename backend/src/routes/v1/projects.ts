import { randomBytes } from "crypto";
import type { FastifyInstance } from "fastify";
import type { Env } from "../../config/env.js";
import { authenticateJwtOrApiKey } from "../../middleware/auth-dual.js";
import { authenticateJwt } from "../../middleware/auth-jwt.js";
import { allocateUniqueProjectSlug, slugifyProjectName } from "../../lib/slug.js";
import { prisma } from "../../lib/prisma.js";
import { projectIdParam } from "../../schemas/params.js";
import { createProjectBodySchema, updateProjectBodySchema } from "../../schemas/projects.js";
import {
  canCreateProjectInOrganization,
  getProjectMembershipRole,
  listOrganizationsWhereUserCanCreateProject,
  requireProjectRole,
  userCanAccessProject,
} from "../../services/rbac.js";
import { listProjectsForUser } from "../../services/projects/list-accessible.js";

export async function registerProjectRoutes(app: FastifyInstance, env: Env): Promise<void> {
  void env;

  app.get("/api/v1/projects", async (req, reply) => {
    if (!(await authenticateJwtOrApiKey(env, req, reply))) return;
    const userId = req.effectiveUserId!;
    const projects = await listProjectsForUser(userId);
    reply.send({ projects });
  });

  app.post("/api/v1/projects", async (req, reply) => {
    if (!(await authenticateJwtOrApiKey(env, req, reply))) return;
    const parsed = createProjectBodySchema.safeParse(req.body);
    if (!parsed.success) {
      reply.code(400).send({ error: "Validation failed", details: parsed.error.flatten() });
      return;
    }
    const userId = req.effectiveUserId!;
    let organizationId = parsed.data.organizationId;
    if (!organizationId) {
      const orgs = await listOrganizationsWhereUserCanCreateProject(userId);
      if (orgs.length === 0) {
        reply.code(403).send({ error: "Forbidden", reason: "no_creatable_organization" });
        return;
      }
      if (orgs.length > 1) {
        reply.code(400).send({
          error: "organizationId required",
          creatableOrganizations: orgs,
        });
        return;
      }
      organizationId = orgs[0]!.id;
    }
    const ok = await canCreateProjectInOrganization(userId, organizationId);
    if (!ok) {
      reply.code(403).send({ error: "Forbidden" });
      return;
    }
    const baseSlug = parsed.data.slug ?? slugifyProjectName(parsed.data.name);
    const slug = await allocateUniqueProjectSlug(baseSlug);
    const webhookSecret = randomBytes(32).toString("hex");
    const project = await prisma.project.create({
      data: {
        name: parsed.data.name,
        slug,
        description: parsed.data.description ?? "",
        organizationId,
        createdById: userId,
        stack: parsed.data.stack ?? [],
        language: parsed.data.language ?? "",
        framework: parsed.data.framework ?? "",
        codeStyle: parsed.data.codeStyle ?? "",
        constraints: parsed.data.constraints ?? "",
        webhookSecret,
        gitRemoteUrl: parsed.data.remoteUrl ?? null,
      },
    });
    reply.code(201).send({
      project,
      webhookSecret: project.webhookSecret,
    });
  });

  app.get("/api/v1/projects/:id", async (req, reply) => {
    if (!(await authenticateJwt(env, req, reply))) return;
    const p = projectIdParam.safeParse(req.params);
    if (!p.success) {
      reply.code(400).send({ error: "Validation failed", details: p.error.flatten() });
      return;
    }
    const userId = req.effectiveUserId!;
    const can = await userCanAccessProject(userId, p.data.id);
    if (!can) {
      reply.code(403).send({ error: "Forbidden" });
      return;
    }
    const project = await prisma.project.findUnique({ where: { id: p.data.id } });
    if (!project) {
      reply.code(404).send({ error: "Not found" });
      return;
    }
    const membershipRole = await getProjectMembershipRole(userId, p.data.id);
    reply.send({ project, membershipRole });
  });

  app.put("/api/v1/projects/:id", async (req, reply) => {
    if (!(await authenticateJwt(env, req, reply))) return;
    const p = projectIdParam.safeParse(req.params);
    if (!p.success) {
      reply.code(400).send({ error: "Validation failed", details: p.error.flatten() });
      return;
    }
    const body = updateProjectBodySchema.safeParse(req.body);
    if (!body.success) {
      reply.code(400).send({ error: "Validation failed", details: body.error.flatten() });
      return;
    }
    const userId = req.effectiveUserId!;
    const role = await requireProjectRole(userId, p.data.id, "MANAGER");
    if (!role.ok) {
      reply.code(role.status).send({ error: "Forbidden" });
      return;
    }
    const project = await prisma.project.update({
      where: { id: p.data.id },
      data: body.data,
    });
    reply.send({ project });
  });

  app.get("/api/v1/projects/:id/context", async (req, reply) => {
    if (!(await authenticateJwt(env, req, reply))) return;
    const p = projectIdParam.safeParse(req.params);
    if (!p.success) {
      reply.code(400).send({ error: "Validation failed", details: p.error.flatten() });
      return;
    }
    const userId = req.effectiveUserId!;
    const can = await userCanAccessProject(userId, p.data.id);
    if (!can) {
      reply.code(403).send({ error: "Forbidden" });
      return;
    }
    reply.send({
      projectId: p.data.id,
      overview: "",
      blocks: [],
      stub: true,
    });
  });
}
