import type { FastifyInstance } from "fastify";
import type { Env } from "../../config/env.js";
import { authenticateJwt } from "../../middleware/auth-jwt.js";
import { prisma } from "../../lib/prisma.js";
import { projectIdParam, uuidParam } from "../../schemas/params.js";
import { updateMemoryBodySchema } from "../../schemas/memory.js";
import { requireProjectRole, userCanAccessProject } from "../../services/rbac.js";
import { agingStateFromScore } from "../../services/aging/decay.js";

export async function registerMemoryRoutes(app: FastifyInstance, env: Env): Promise<void> {
  void env;

  app.get("/api/v1/projects/:id/memory", async (req, reply) => {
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
    const entries = await prisma.memoryEntry.findMany({
      where: { projectId: p.data.id },
      orderBy: { updatedAt: "desc" },
    });
    reply.send({ entries });
  });

  app.get("/api/v1/memory/:id", async (req, reply) => {
    if (!(await authenticateJwt(env, req, reply))) return;
    const p = uuidParam.safeParse(req.params);
    if (!p.success) {
      reply.code(400).send({ error: "Validation failed", details: p.error.flatten() });
      return;
    }
    const userId = req.effectiveUserId!;
    const entry = await prisma.memoryEntry.findUnique({ where: { id: p.data.id } });
    if (!entry) {
      reply.code(404).send({ error: "Not found" });
      return;
    }
    const can = await userCanAccessProject(userId, entry.projectId);
    if (!can) {
      reply.code(403).send({ error: "Forbidden" });
      return;
    }
    reply.send({ entry });
  });

  app.put("/api/v1/memory/:id", async (req, reply) => {
    if (!(await authenticateJwt(env, req, reply))) return;
    const p = uuidParam.safeParse(req.params);
    if (!p.success) {
      reply.code(400).send({ error: "Validation failed", details: p.error.flatten() });
      return;
    }
    const body = updateMemoryBodySchema.safeParse(req.body);
    if (!body.success) {
      reply.code(400).send({ error: "Validation failed", details: body.error.flatten() });
      return;
    }
    const userId = req.effectiveUserId!;
    const entry = await prisma.memoryEntry.findUnique({ where: { id: p.data.id } });
    if (!entry) {
      reply.code(404).send({ error: "Not found" });
      return;
    }
    const role = await requireProjectRole(userId, entry.projectId, "MANAGER");
    if (!role.ok) {
      reply.code(403).send({ error: "Forbidden" });
      return;
    }
    const updated = await prisma.memoryEntry.update({
      where: { id: entry.id },
      data: body.data,
    });
    reply.send({ entry: updated });
  });

  app.delete("/api/v1/memory/:id", async (req, reply) => {
    if (!(await authenticateJwt(env, req, reply))) return;
    const p = uuidParam.safeParse(req.params);
    if (!p.success) {
      reply.code(400).send({ error: "Validation failed", details: p.error.flatten() });
      return;
    }
    const userId = req.effectiveUserId!;
    const entry = await prisma.memoryEntry.findUnique({ where: { id: p.data.id } });
    if (!entry) {
      reply.code(404).send({ error: "Not found" });
      return;
    }
    const role = await requireProjectRole(userId, entry.projectId, "MANAGER");
    if (!role.ok) {
      reply.code(403).send({ error: "Forbidden" });
      return;
    }
    await prisma.memoryEntry.update({
      where: { id: entry.id },
      data: { status: "aged_out" },
    });
    reply.send({ ok: true });
  });

  app.put("/api/v1/memory/:id/refresh", async (req, reply) => {
    if (!(await authenticateJwt(env, req, reply))) return;
    const p = uuidParam.safeParse(req.params);
    if (!p.success) {
      reply.code(400).send({ error: "Validation failed", details: p.error.flatten() });
      return;
    }
    const userId = req.effectiveUserId!;
    const entry = await prisma.memoryEntry.findUnique({ where: { id: p.data.id } });
    if (!entry) {
      reply.code(404).send({ error: "Not found" });
      return;
    }
    const role = await requireProjectRole(userId, entry.projectId, "MANAGER");
    if (!role.ok) {
      reply.code(403).send({ error: "Forbidden" });
      return;
    }
    const updated = await prisma.memoryEntry.update({
      where: { id: entry.id },
      data: { agingScore: 1.0, lastAccessedAt: new Date() },
    });
    reply.send({ entry: updated });
  });

  app.get("/api/v1/projects/:id/aging", async (req, reply) => {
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
    const entries = await prisma.memoryEntry.findMany({
      where: { projectId: p.data.id, agingScore: { lt: 0.4 } },
      orderBy: { agingScore: "asc" },
    });
    reply.send({
      entries: entries.map((e) => ({
        ...e,
        agingState: agingStateFromScore(e.agingScore),
      })),
    });
  });
}
