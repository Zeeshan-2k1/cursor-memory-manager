import type { FastifyInstance, FastifyReply, FastifyRequest } from "fastify";
import type { Env } from "../config/env.js";
import { getRedis } from "../lib/redis.js";

function clientKey(kind: "ip" | "key", id: string): string {
  return `cmm:rl:${kind}:${id}`;
}

async function allow(
  redis: ReturnType<typeof getRedis>,
  key: string,
  limit: number,
): Promise<boolean> {
  const n = await redis.incr(key);
  if (n === 1) {
    await redis.pexpire(key, 60_000);
  }
  return n <= limit;
}

/** Stricter limit for starting device auth (per IP). */
export async function enforceDeviceAuthStartRateLimit(
  env: Env,
  req: FastifyRequest,
  reply: FastifyReply,
): Promise<boolean> {
  const redis = getRedis(env);
  const ip = req.ip;
  const limit = env.RATE_LIMIT_DEVICE_AUTH_PER_MINUTE;
  const key = `cmm:rl:device_auth_start:${ip}`;
  const ok = await allow(redis, key, limit);
  if (!ok) {
    reply.code(429).send({ error: "Too Many Requests", scope: "device_auth" });
    return false;
  }
  return true;
}

export function attachIpRateLimit(app: FastifyInstance, env: Env): void {
  const redis = getRedis(env);
  const ipLimit = env.RATE_LIMIT_IP_PER_MINUTE;

  app.addHook("onRequest", async (req: FastifyRequest, reply: FastifyReply) => {
    const ip = req.ip;
    const ipOk = await allow(redis, clientKey("ip", ip), ipLimit);
    if (!ipOk) {
      reply.code(429).send({ error: "Too Many Requests", scope: "ip" });
    }
  });
}

/** Call after API key is resolved (sets apiKeyId on request). */
export async function enforceApiKeyRateLimit(
  env: Env,
  req: FastifyRequest,
  reply: FastifyReply,
): Promise<boolean> {
  const id = req.apiKeyId;
  if (!id) return true;
  const redis = getRedis(env);
  const ok = await allow(redis, clientKey("key", id), env.RATE_LIMIT_API_KEY_PER_MINUTE);
  if (!ok) {
    reply.code(429).send({ error: "Too Many Requests", scope: "api_key" });
    return false;
  }
  return true;
}
