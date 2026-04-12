import type { FastifyInstance } from "fastify";
import type { Env } from "../../config/env.js";
import { authenticateJwt } from "../../middleware/auth-jwt.js";
import { prisma } from "../../lib/prisma.js";
import { projectIdParam, uuidParam } from "../../schemas/params.js";
import { approveBodySchema, rejectBodySchema } from "../../schemas/approvals.js";
import { broadcastApproval } from "../../services/approval-events.js";
import { requireProjectRole } from "../../services/rbac.js";

export async function registerApprovalRoutes(app: FastifyInstance, env: Env): Promise<void> {
  void env;

  app.get("/api/v1/projects/:id/pending", async (req, reply) => {
    if (!(await authenticateJwt(env, req, reply))) return;
    const p = projectIdParam.safeParse(req.params);
    if (!p.success) {
      reply.code(400).send({ error: "Validation failed", details: p.error.flatten() });
      return;
    }
    const userId = req.effectiveUserId!;
    const role = await requireProjectRole(userId, p.data.id, "VIEWER");
    if (!role.ok) {
      reply.code(403).send({ error: "Forbidden" });
      return;
    }
    const items = await prisma.approvalQueueItem.findMany({
      where: { projectId: p.data.id, status: "pending" },
      orderBy: { submittedAt: "desc" },
      include: { memoryEntry: true },
    });
    reply.send({ items });
  });

  app.put("/api/v1/approvals/:id/approve", async (req, reply) => {
    if (!(await authenticateJwt(env, req, reply))) return;
    const p = uuidParam.safeParse(req.params);
    if (!p.success) {
      reply.code(400).send({ error: "Validation failed", details: p.error.flatten() });
      return;
    }
    const body = approveBodySchema.safeParse(req.body ?? {});
    if (!body.success) {
      reply.code(400).send({ error: "Validation failed", details: body.error.flatten() });
      return;
    }
    const userId = req.effectiveUserId!;
    const item = await prisma.approvalQueueItem.findUnique({
      where: { id: p.data.id },
      include: { memoryEntry: true },
    });
    if (!item) {
      reply.code(404).send({ error: "Not found" });
      return;
    }
    const role = await requireProjectRole(userId, item.projectId, "MANAGER");
    if (!role.ok) {
      reply.code(403).send({ error: "Forbidden" });
      return;
    }
    if (item.mandatoryApproval && item.priority === "breaking_change") {
      // still allow manager approval — PRD: cannot auto-approve; human approve is OK
    }
    await prisma.$transaction([
      prisma.approvalQueueItem.update({
        where: { id: item.id },
        data: {
          status: "approved",
          reviewedById: userId,
          reviewedAt: new Date(),
          managerComment: body.data.comment ?? null,
        },
      }),
      prisma.memoryEntry.update({
        where: { id: item.memoryEntryId },
        data: {
          status: "approved",
          approvedById: userId,
          approvedAt: new Date(),
        },
      }),
    ]);
    broadcastApproval(item.projectId, {
      type: "queue_changed",
      projectId: item.projectId,
      itemId: item.id,
      status: "approved",
    });
    reply.send({ ok: true });
  });

  app.put("/api/v1/approvals/:id/reject", async (req, reply) => {
    if (!(await authenticateJwt(env, req, reply))) return;
    const p = uuidParam.safeParse(req.params);
    if (!p.success) {
      reply.code(400).send({ error: "Validation failed", details: p.error.flatten() });
      return;
    }
    const body = rejectBodySchema.safeParse(req.body);
    if (!body.success) {
      reply.code(400).send({ error: "Validation failed", details: body.error.flatten() });
      return;
    }
    const userId = req.effectiveUserId!;
    const item = await prisma.approvalQueueItem.findUnique({
      where: { id: p.data.id },
      include: { memoryEntry: true },
    });
    if (!item) {
      reply.code(404).send({ error: "Not found" });
      return;
    }
    const role = await requireProjectRole(userId, item.projectId, "MANAGER");
    if (!role.ok) {
      reply.code(403).send({ error: "Forbidden" });
      return;
    }
    await prisma.$transaction([
      prisma.approvalQueueItem.update({
        where: { id: item.id },
        data: {
          status: "rejected",
          reviewedById: userId,
          reviewedAt: new Date(),
          managerComment: body.data.reason,
        },
      }),
      prisma.memoryEntry.update({
        where: { id: item.memoryEntryId },
        data: {
          status: "rejected",
          rejectionReason: body.data.reason,
        },
      }),
    ]);
    broadcastApproval(item.projectId, {
      type: "queue_changed",
      projectId: item.projectId,
      itemId: item.id,
      status: "rejected",
    });
    reply.send({ ok: true });
  });

  app.get("/api/v1/approvals/:id/diff", async (req, reply) => {
    if (!(await authenticateJwt(env, req, reply))) return;
    const p = uuidParam.safeParse(req.params);
    if (!p.success) {
      reply.code(400).send({ error: "Validation failed", details: p.error.flatten() });
      return;
    }
    const userId = req.effectiveUserId!;
    const item = await prisma.approvalQueueItem.findUnique({ where: { id: p.data.id } });
    if (!item) {
      reply.code(404).send({ error: "Not found" });
      return;
    }
    const role = await requireProjectRole(userId, item.projectId, "VIEWER");
    if (!role.ok) {
      reply.code(403).send({ error: "Forbidden" });
      return;
    }
    reply.send({
      id: item.id,
      diff: item.diff ?? "",
      commitMessage: item.commitMessage,
      changedFiles: item.changedFiles,
    });
  });
}
