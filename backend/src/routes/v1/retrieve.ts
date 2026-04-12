import type { FastifyInstance } from "fastify";
import type { Env } from "../../config/env.js";
import { authenticateJwtOrApiKey } from "../../middleware/auth-dual.js";
import { retrieveBodySchema } from "../../schemas/retrieve.js";
import { semanticRetrieve } from "../../services/retrieval/search.js";
import { requireProjectRole } from "../../services/rbac.js";

export async function registerRetrieveRoutes(app: FastifyInstance, env: Env): Promise<void> {
  app.post("/api/v1/retrieve", async (req, reply) => {
    const parsed = retrieveBodySchema.safeParse(req.body);
    if (!parsed.success) {
      reply.code(400).send({ error: "Validation failed", details: parsed.error.flatten() });
      return;
    }

    const projectId = parsed.data.projectId;
    if (!(await authenticateJwtOrApiKey(env, req, reply, { projectId }))) {
      return;
    }

    const userId = req.effectiveUserId!;
    const role = await requireProjectRole(userId, projectId, "VIEWER");
    if (!role.ok) {
      reply.code(role.status).send({ error: role.status === 403 ? "Forbidden" : "Not found" });
      return;
    }

    const topK = parsed.data.topK ?? 8;
    const result = await semanticRetrieve(env, {
      projectId,
      query: parsed.data.query,
      topK,
    });

    reply.send({
      projectId,
      query: parsed.data.query,
      topK,
      entries: result.entries,
      includeCrossService: parsed.data.includeCrossService ?? false,
    });
  });
}
