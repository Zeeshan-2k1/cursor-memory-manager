import type { FastifyReply, FastifyRequest } from "fastify";
import { API_KEY_PREFIX_LENGTH } from "../constants.js";
import type { Env } from "../config/env.js";
import { verifyApiKey } from "../lib/bcrypt.js";
import { prisma } from "../lib/prisma.js";
import { enforceApiKeyRateLimit } from "./rate-limit.js";
import { userCanAccessProject } from "../services/rbac.js";

export type ApiKeyAuthOptions = {
  /** If set, require access to this project or respond 403 */
  projectId?: string;
};

export async function authenticateApiKey(
  env: Env,
  req: FastifyRequest,
  reply: FastifyReply,
  options?: ApiKeyAuthOptions,
): Promise<boolean> {
  const auth = req.headers.authorization;
  if (!auth?.startsWith("Bearer ")) {
    reply.code(401).send({ error: "Unauthorized", reason: "missing_bearer" });
    return false;
  }
  const token = auth.slice("Bearer ".length).trim();
  if (token.length < API_KEY_PREFIX_LENGTH) {
    reply.code(401).send({ error: "Unauthorized", reason: "invalid_key" });
    return false;
  }
  const keyPrefix = token.slice(0, API_KEY_PREFIX_LENGTH);

  const candidates = await prisma.apiKey.findMany({
    where: {
      keyPrefix,
      isActive: true,
      revokedAt: null,
    },
    select: { id: true, userId: true, keyHash: true },
  });

  let matched: { id: string; userId: string } | null = null;
  for (const c of candidates) {
    if (await verifyApiKey(token, c.keyHash)) {
      matched = { id: c.id, userId: c.userId };
      break;
    }
  }

  if (!matched) {
    reply.code(401).send({ error: "Unauthorized", reason: "invalid_key" });
    return false;
  }

  req.apiKeyId = matched.id;
  req.userId = matched.userId;
  req.effectiveUserId = matched.userId;
  req.authMethod = "api_key";

  await prisma.apiKey.update({
    where: { id: matched.id },
    data: { lastUsedAt: new Date() },
  });

  const rl = await enforceApiKeyRateLimit(env, req, reply);
  if (!rl) return false;

  const projectId = options?.projectId;
  if (projectId) {
    const ok = await userCanAccessProject(matched.userId, projectId);
    if (!ok) {
      reply.code(403).send({ error: "Forbidden", reason: "project_access" });
      return false;
    }
  }

  return true;
}
