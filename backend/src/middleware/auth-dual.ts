import type { FastifyReply, FastifyRequest } from "fastify";
import type { Env } from "../config/env.js";
import { authenticateApiKey, type ApiKeyAuthOptions } from "./auth-api-key.js";
import { authenticateJwt } from "./auth-jwt.js";

/**
 * Bearer `cmm_*` → API key; otherwise treat as JWT access token.
 */
export async function authenticateJwtOrApiKey(
  env: Env,
  req: FastifyRequest,
  reply: FastifyReply,
  apiKeyOptions?: ApiKeyAuthOptions,
): Promise<boolean> {
  const auth = req.headers.authorization;
  const token = auth?.startsWith("Bearer ") ? auth.slice("Bearer ".length).trim() : "";
  if (token.startsWith("cmm_")) {
    return authenticateApiKey(env, req, reply, apiKeyOptions);
  }
  return authenticateJwt(env, req, reply);
}
