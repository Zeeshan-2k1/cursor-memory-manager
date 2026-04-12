import type { FastifyInstance } from "fastify";
import type { Env } from "../../config/env.js";
import { authenticateJwtOrApiKey } from "../../middleware/auth-dual.js";
import { authenticateJwt } from "../../middleware/auth-jwt.js";
import { orgIdParam, projectIdParam } from "../../schemas/params.js";
import { explainProjectBodySchema } from "../../schemas/explain.js";
import { userCanAccessProject } from "../../services/rbac.js";
import { explainProjectForUser } from "../../services/explain/project.js";

export async function registerExplainRoutes(app: FastifyInstance, env: Env): Promise<void> {
  void env;

  app.post("/api/v1/projects/:id/explain", async (req, reply) => {
    if (!(await authenticateJwtOrApiKey(env, req, reply))) return;
    const p = projectIdParam.safeParse(req.params);
    if (!p.success) {
      reply.code(400).send({ error: "Validation failed", details: p.error.flatten() });
      return;
    }
    const body = explainProjectBodySchema.safeParse(req.body ?? {});
    if (!body.success) {
      reply.code(400).send({ error: "Validation failed", details: body.error.flatten() });
      return;
    }
    const userId = req.effectiveUserId!;
    const can = await userCanAccessProject(userId, p.data.id);
    if (!can) {
      reply.code(403).send({ error: "Forbidden" });
      return;
    }
    const result = await explainProjectForUser(env, userId, p.data.id, body.data);
    reply.send(result);
  });

  app.get("/api/v1/org/:id/explain", async (req, reply) => {
    if (!(await authenticateJwt(env, req, reply))) return;
    const p = orgIdParam.safeParse(req.params);
    if (!p.success) {
      reply.code(400).send({ error: "Validation failed", details: p.error.flatten() });
      return;
    }
    reply.code(501).send({ stub: true, organizationId: p.data.id });
  });
}
