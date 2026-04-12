import type { FastifyInstance } from "fastify";
import type { Env } from "../../config/env.js";
import { authenticateApiKey } from "../../middleware/auth-api-key.js";
import { getBackendVersion } from "../../lib/version.js";

/**
 * Agent runtime config after login (HMAC key id for rotation, version, features).
 * Ingest verification uses getIngestHmacSecret(); clients should send X-CMM-Hmac-Key-Id when rotating.
 */
export async function registerAgentConfigRoutes(app: FastifyInstance, env: Env): Promise<void> {
  app.get("/api/v1/agent/config", async (req, reply) => {
    if (!(await authenticateApiKey(env, req, reply))) return;
    reply.send({
      hmac_key_id: env.HMAC_KEY_ID,
      backend_version: getBackendVersion(),
      features: ["device_auth", "ingest_hmac"],
    });
  });
}
