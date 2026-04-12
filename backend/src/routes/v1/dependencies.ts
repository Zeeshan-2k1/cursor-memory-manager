import type { FastifyInstance } from "fastify";
import type { Env } from "../../config/env.js";
import { authenticateJwt } from "../../middleware/auth-jwt.js";
import { prisma } from "../../lib/prisma.js";
import { orgIdParam, projectIdParam, uuidParam } from "../../schemas/params.js";
import { createDependencyBodySchema } from "../../schemas/dependencies.js";
import { requireProjectRole, userCanAccessProject } from "../../services/rbac.js";

export async function registerDependencyRoutes(app: FastifyInstance, env: Env): Promise<void> {
  void env;

  app.get("/api/v1/projects/:id/dependencies", async (req, reply) => {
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
    const deps = await prisma.serviceDependency.findMany({
      where: { fromProjectId: p.data.id },
      include: { toProject: true },
    });
    reply.send({ dependencies: deps });
  });

  app.get("/api/v1/projects/:id/dependents", async (req, reply) => {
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
    const deps = await prisma.serviceDependency.findMany({
      where: { toProjectId: p.data.id },
      include: { fromProject: true },
    });
    reply.send({ dependents: deps });
  });

  app.post("/api/v1/dependencies", async (req, reply) => {
    if (!(await authenticateJwt(env, req, reply))) return;
    const parsed = createDependencyBodySchema.safeParse(req.body);
    if (!parsed.success) {
      reply.code(400).send({ error: "Validation failed", details: parsed.error.flatten() });
      return;
    }
    const userId = req.effectiveUserId!;
    const r1 = await requireProjectRole(userId, parsed.data.fromProjectId, "DEVELOPER");
    const r2 = await requireProjectRole(userId, parsed.data.toProjectId, "DEVELOPER");
    if (!r1.ok || !r2.ok) {
      reply.code(403).send({ error: "Forbidden" });
      return;
    }
    const dep = await prisma.serviceDependency.create({
      data: {
        fromProjectId: parsed.data.fromProjectId,
        toProjectId: parsed.data.toProjectId,
        dependencyType: parsed.data.dependencyType,
        contractRef: parsed.data.contractRef ?? null,
        notes: parsed.data.notes ?? null,
      },
    });
    reply.code(201).send({ dependency: dep });
  });

  app.put("/api/v1/dependencies/:id/confirm", async (req, reply) => {
    if (!(await authenticateJwt(env, req, reply))) return;
    const p = uuidParam.safeParse(req.params);
    if (!p.success) {
      reply.code(400).send({ error: "Validation failed", details: p.error.flatten() });
      return;
    }
    const userId = req.effectiveUserId!;
    const dep = await prisma.serviceDependency.findUnique({ where: { id: p.data.id } });
    if (!dep) {
      reply.code(404).send({ error: "Not found" });
      return;
    }
    const role = await requireProjectRole(userId, dep.fromProjectId, "MANAGER");
    if (!role.ok) {
      reply.code(403).send({ error: "Forbidden" });
      return;
    }
    const updated = await prisma.serviceDependency.update({
      where: { id: dep.id },
      data: { confirmedAt: new Date() },
    });
    reply.send({ dependency: updated });
  });

  app.get("/api/v1/org/:id/graph", async (req, reply) => {
    if (!(await authenticateJwt(env, req, reply))) return;
    const p = orgIdParam.safeParse(req.params);
    if (!p.success) {
      reply.code(400).send({ error: "Validation failed", details: p.error.flatten() });
      return;
    }
    const userId = req.effectiveUserId!;
    const ok = await prisma.organizationMember.findFirst({
      where: { userId, organizationId: p.data.id, role: "ADMIN" },
    });
    const user = await prisma.user.findUnique({ where: { id: userId }, select: { isSuperAdmin: true } });
    if (!ok && !user?.isSuperAdmin) {
      reply.code(403).send({ error: "Forbidden" });
      return;
    }
    const projects = await prisma.project.findMany({
      where: { organizationId: p.data.id },
      select: { id: true, name: true, slug: true },
    });
    const deps = await prisma.serviceDependency.findMany({
      where: {
        OR: [
          { fromProjectId: { in: projects.map((x) => x.id) } },
          { toProjectId: { in: projects.map((x) => x.id) } },
        ],
      },
    });
    reply.send({ projects, edges: deps });
  });
}
