import { createHash, randomBytes } from "crypto";
import type { Env } from "../config/env.js";
import { prisma } from "../lib/prisma.js";
import { getRedis } from "../lib/redis.js";
import { createApiKeyForUser } from "./api-keys.js";

export const DEVICE_AUTH_EXPIRES_SEC = 300;
export const DEVICE_POLL_INTERVAL_SEC = 3;

function hashDeviceCode(raw: string): string {
  return createHash("sha256").update(raw, "utf8").digest("hex");
}

function generateUserCode(): string {
  const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  let s = "";
  for (let i = 0; i < 8; i++) {
    s += alphabet[randomBytes(1)[0]! % alphabet.length];
  }
  return `${s.slice(0, 4)}-${s.slice(4, 8)}`;
}

function generateDeviceCode(): string {
  return randomBytes(32).toString("hex");
}

function normalizeUserCode(input: string): string {
  const t = input.trim().toUpperCase().replace(/\s+/g, "");
  if (t.length === 8 && !t.includes("-")) {
    return `${t.slice(0, 4)}-${t.slice(4)}`;
  }
  return t;
}

export async function createDeviceSession(env: Env): Promise<{
  device_code: string;
  user_code: string;
  verification_url: string;
  expires_in: number;
  interval: number;
}> {
  for (let attempt = 0; attempt < 15; attempt++) {
    const deviceCode = generateDeviceCode();
    const deviceCodeHash = hashDeviceCode(deviceCode);
    const userCode = generateUserCode();
    const expiresAt = new Date(Date.now() + DEVICE_AUTH_EXPIRES_SEC * 1000);
    try {
      await prisma.deviceAuthSession.create({
        data: {
          deviceCodeHash,
          userCode,
          status: "pending",
          expiresAt,
        },
      });
      const base = env.PUBLIC_APP_URL.replace(/\/$/, "");
      return {
        device_code: deviceCode,
        user_code: userCode,
        verification_url: `${base}/device`,
        expires_in: DEVICE_AUTH_EXPIRES_SEC,
        interval: DEVICE_POLL_INTERVAL_SEC,
      };
    } catch {
      // unique collision on deviceCodeHash or userCode
    }
  }
  throw new Error("Failed to allocate device session");
}

export async function pollDeviceToken(
  env: Env,
  deviceCode: string,
): Promise<
  | { status: "pending" }
  | { status: "expired" }
  | { status: "consumed" }
  | {
      status: "approved";
      api_key: string;
      user: { id: string; email: string; name: string | null; role: string };
    }
> {
  const hash = hashDeviceCode(deviceCode.trim());
  const session = await prisma.deviceAuthSession.findUnique({
    where: { deviceCodeHash: hash },
  });
  if (!session) {
    return { status: "expired" };
  }
  const now = new Date();
  if (session.status === "pending" && session.expiresAt < now) {
    await prisma.deviceAuthSession.update({
      where: { id: session.id },
      data: { status: "expired" },
    });
    return { status: "expired" };
  }
  if (session.status === "pending") {
    return { status: "pending" };
  }
  if (session.status === "expired") {
    return { status: "expired" };
  }
  const redis = getRedis(env);
  const rkey = `cmm:device:delivery:${hash}`;
  const raw = await redis.get(rkey);
  if (!raw) {
    return { status: "consumed" };
  }
  let parsed: { apiKey: string; userId: string };
  try {
    parsed = JSON.parse(raw) as { apiKey: string; userId: string };
  } catch {
    await redis.del(rkey);
    return { status: "expired" };
  }
  await redis.del(rkey);
  const user = await prisma.user.findUnique({
    where: { id: parsed.userId },
    select: { id: true, email: true, isSuperAdmin: true },
  });
  if (!user) {
    return { status: "expired" };
  }
  const local = user.email.split("@")[0] ?? user.email;
  return {
    status: "approved",
    api_key: parsed.apiKey,
    user: {
      id: user.id,
      email: user.email,
      name: local,
      role: user.isSuperAdmin ? "super_admin" : "user",
    },
  };
}

export async function approveDeviceByUserCode(
  env: Env,
  userId: string,
  userCodeRaw: string,
): Promise<{ ok: true } | { ok: false; error: string }> {
  const formatted = normalizeUserCode(userCodeRaw);
  if (formatted.length < 9) {
    return { ok: false, error: "invalid_or_expired_code" };
  }

  const session = await prisma.deviceAuthSession.findFirst({
    where: {
      userCode: formatted,
      status: "pending",
      expiresAt: { gt: new Date() },
    },
  });
  if (!session) {
    return { ok: false, error: "invalid_or_expired_code" };
  }

  const created = await createApiKeyForUser(env, userId, {
    label: "CLI (device login)",
    scopes: [],
    keyType: "dev",
  });

  const redis = getRedis(env);
  const rkey = `cmm:device:delivery:${session.deviceCodeHash}`;
  await redis.setex(
    rkey,
    DEVICE_AUTH_EXPIRES_SEC,
    JSON.stringify({ apiKey: created.key, userId }),
  );

  await prisma.deviceAuthSession.update({
    where: { id: session.id },
    data: {
      status: "approved",
      userId,
      apiKeyId: created.id,
      approvedAt: new Date(),
    },
  });

  return { ok: true };
}

/** Remove stale device sessions (cron every ~10 minutes). */
export async function purgeExpiredDeviceSessions(): Promise<number> {
  const now = new Date();
  const oldApproved = new Date(now.getTime() - 60 * 60 * 1000);
  const res = await prisma.deviceAuthSession.deleteMany({
    where: {
      OR: [
        { status: "pending", expiresAt: { lt: now } },
        { status: "approved", approvedAt: { lt: oldApproved } },
        { status: "expired" },
      ],
    },
  });
  return res.count;
}
