import { z } from "zod";
import type { FastifyInstance } from "fastify";
import type { Env } from "../../config/env.js";
import { authenticateJwt } from "../../middleware/auth-jwt.js";
import { projectIdParam } from "../../schemas/params.js";
import { createSourceBodySchema } from "../../schemas/sources.js";
import { requireProjectRole } from "../../services/rbac.js";

export async function registerSourceRoutes(app: FastifyInstance, env: Env): Promise<void> {
  void env;

  app.post("/api/v1/sources", async (req, reply) => {
    if (!(await authenticateJwt(env, req, reply))) return;
    const parsed = createSourceBodySchema
      .extend({ projectId: z.string().uuid() })
      .safeParse(req.body);
    if (!parsed.success) {
      reply.code(400).send({ error: "Validation failed", details: parsed.error.flatten() });
      return;
    }
    const userId = req.effectiveUserId!;
    const role = await requireProjectRole(userId, parsed.data.projectId, "DEVELOPER");
    if (!role.ok) {
      reply.code(403).send({ error: "Forbidden" });
      return;
    }
    reply.code(501).send({ stub: true, message: "Sources ingestion not implemented in this build" });
  });

  app.get("/api/v1/projects/:id/sources", async (req, reply) => {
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
    reply.send({ sources: [] });
  });
}
