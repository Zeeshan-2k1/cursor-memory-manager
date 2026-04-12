import type { FastifyReply, FastifyRequest } from "fastify";
import type { Env } from "../config/env.js";
import { verifyAccessToken } from "../lib/jwt.js";

export async function authenticateJwt(
  env: Env,
  req: FastifyRequest,
  reply: FastifyReply,
): Promise<boolean> {
  const auth = req.headers.authorization;
  if (!auth?.startsWith("Bearer ")) {
    reply.code(401).send({ error: "Unauthorized", reason: "missing_bearer" });
    return false;
  }
  const token = auth.slice("Bearer ".length).trim();
  try {
    const payload = verifyAccessToken(env, token);
    req.userId = payload.sub;
    req.effectiveUserId = payload.sub;
    req.authMethod = "jwt";
    return true;
  } catch {
    reply.code(401).send({ error: "Unauthorized", reason: "invalid_token" });
    return false;
  }
}
