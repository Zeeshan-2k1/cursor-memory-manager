import type { FastifyInstance } from "fastify";
import type { Env } from "../../config/env.js";
import { authenticateJwt } from "../../middleware/auth-jwt.js";
import { enforceDeviceAuthStartRateLimit } from "../../middleware/rate-limit.js";
import {
  deviceAuthApproveBodySchema,
  deviceAuthStartBodySchema,
  deviceAuthTokenBodySchema,
} from "../../schemas/auth.js";
import {
  approveDeviceByUserCode,
  createDeviceSession,
  pollDeviceToken,
} from "../../services/device-auth.js";

export async function registerDeviceAuthRoutes(app: FastifyInstance, env: Env): Promise<void> {
  app.post("/api/v1/auth/device", async (req, reply) => {
    if (!(await enforceDeviceAuthStartRateLimit(env, req, reply))) return;
    const parsed = deviceAuthStartBodySchema.safeParse(req.body ?? {});
    if (!parsed.success) {
      reply.code(400).send({ error: "Validation failed", details: parsed.error.flatten() });
      return;
    }
    const session = await createDeviceSession(env);
    reply.send(session);
  });

  app.post("/api/v1/auth/device/token", async (req, reply) => {
    const parsed = deviceAuthTokenBodySchema.safeParse(req.body ?? {});
    if (!parsed.success) {
      reply.code(400).send({ error: "Validation failed", details: parsed.error.flatten() });
      return;
    }
    const result = await pollDeviceToken(env, parsed.data.device_code);
    reply.send(result);
  });

  app.post("/api/v1/auth/device/approve", async (req, reply) => {
    if (!(await authenticateJwt(env, req, reply))) return;
    const parsed = deviceAuthApproveBodySchema.safeParse(req.body ?? {});
    if (!parsed.success) {
      reply.code(400).send({ error: "Validation failed", details: parsed.error.flatten() });
      return;
    }
    const userId = req.effectiveUserId!;
    const res = await approveDeviceByUserCode(env, userId, parsed.data.user_code);
    if (!res.ok) {
      reply.code(400).send({ error: res.error });
      return;
    }
    reply.send({ ok: true });
  });
}
