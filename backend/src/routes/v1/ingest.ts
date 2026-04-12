import type { FastifyInstance } from "fastify";
import type { Queue } from "bullmq";
import { getIngestHmacSecret, type Env } from "../../config/env.js";
import { stableStringify } from "../../lib/stable-json.js";
import { verifyWebhookHmacSha256Hex } from "../../lib/hmac.js";
import { authenticateApiKey } from "../../middleware/auth-api-key.js";
import { ingestBodySchema } from "../../schemas/ingest.js";
import type { IngestJobData } from "../../services/ingestion/queue.js";
import { requireProjectRole } from "../../services/rbac.js";

export async function registerIngestRoutes(
  app: FastifyInstance,
  env: Env,
  ingestQueue: Queue<IngestJobData>,
): Promise<void> {
  app.post("/api/v1/ingest", async (req, reply) => {
    const parsed = ingestBodySchema.safeParse(req.body);
    if (!parsed.success) {
      reply.code(400).send({ error: "Validation failed", details: parsed.error.flatten() });
      return;
    }
    const sig = req.headers["x-cmm-signature"];
    const payload = stableStringify(parsed.data);
    if (!verifyWebhookHmacSha256Hex(getIngestHmacSecret(env), payload, Array.isArray(sig) ? sig[0] : sig)) {
      reply.code(401).send({ error: "Invalid signature" });
      return;
    }

    if (!(await authenticateApiKey(env, req, reply, { projectId: parsed.data.projectId }))) {
      return;
    }

    const userId = req.effectiveUserId!;
    const role = await requireProjectRole(userId, parsed.data.projectId, "DEVELOPER");
    if (!role.ok) {
      reply.code(role.status).send({ error: role.status === 403 ? "Forbidden" : "Not found" });
      return;
    }

    const job: IngestJobData = {
      projectId: parsed.data.projectId,
      submittedByUserId: userId,
      diff: parsed.data.diff,
      commitMessage: parsed.data.commitMessage,
      changedFiles: parsed.data.changedFiles,
      classification: parsed.data.classification,
      metadata: parsed.data.metadata,
      localContextSnapshot: parsed.data.localContextSnapshot,
    };

    await ingestQueue.add("ingest", job, {
      attempts: 3,
      backoff: { type: "exponential", delay: 2000 },
      removeOnComplete: true,
    });

    reply.code(202).send({ accepted: true });
  });
}
