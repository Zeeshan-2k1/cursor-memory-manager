import type { FastifyInstance } from "fastify";
import type { Env } from "../../config/env.js";
import { authenticateJwt } from "../../middleware/auth-jwt.js";
import { prisma } from "../../lib/prisma.js";
import { projectIdParam, uuidParam } from "../../schemas/params.js";
import { inviteUserBodySchema, updateUserRoleBodySchema } from "../../schemas/users.js";
import { requireProjectRole } from "../../services/rbac.js";

export async function registerUserRoutes(app: FastifyInstance, env: Env): Promise<void> {
  void env;

  app.post("/api/v1/users/invite", async (req, reply) => {
    if (!(await authenticateJwt(env, req, reply))) return;
    const parsed = inviteUserBodySchema.safeParse(req.body);
    if (!parsed.success) {
      reply.code(400).send({ error: "Validation failed", details: parsed.error.flatten() });
      return;
    }
    const userId = req.effectiveUserId!;
    const role = await requireProjectRole(userId, parsed.data.projectId, "MANAGER");
    if (!role.ok) {
      reply.code(403).send({ error: "Forbidden" });
      return;
    }
    reply.code(501).send({
      stub: true,
      message: "Invite flow requires email provider; use seed script to create users in dev.",
    });
  });

  app.put("/api/v1/users/:id/role", async (req, reply) => {
    if (!(await authenticateJwt(env, req, reply))) return;
    const p = uuidParam.safeParse(req.params);
    if (!p.success) {
      reply.code(400).send({ error: "Validation failed", details: p.error.flatten() });
      return;
    }
    const body = updateUserRoleBodySchema.safeParse(req.body);
    if (!body.success) {
      reply.code(400).send({ error: "Validation failed", details: body.error.flatten() });
      return;
    }
    const actorId = req.effectiveUserId!;
    const role = await requireProjectRole(actorId, body.data.projectId, "MANAGER");
    if (!role.ok) {
      reply.code(403).send({ error: "Forbidden" });
      return;
    }
    await prisma.projectMembership.upsert({
      where: {
        userId_projectId: { userId: p.data.id, projectId: body.data.projectId },
      },
      create: {
        userId: p.data.id,
        projectId: body.data.projectId,
        role: body.data.role,
      },
      update: { role: body.data.role },
    });
    reply.send({ ok: true });
  });

  app.get("/api/v1/projects/:id/audit", async (req, reply) => {
    if (!(await authenticateJwt(env, req, reply))) return;
    const p = projectIdParam.safeParse(req.params);
    if (!p.success) {
      reply.code(400).send({ error: "Validation failed", details: p.error.flatten() });
      return;
    }
    const userId = req.effectiveUserId!;
    const role = await requireProjectRole(userId, p.data.id, "MANAGER");
    if (!role.ok) {
      reply.code(403).send({ error: "Forbidden" });
      return;
    }
    reply.send({ events: [] });
  });
}
