import { randomBytes, randomUUID } from "crypto";
import type { Env } from "../../config/env.js";
import { hashPassword, verifyPassword } from "../../lib/bcrypt.js";
import { prisma } from "../../lib/prisma.js";

export function parseRefreshCookie(raw: string | undefined): { id: string; secret: string } | null {
  if (!raw) return null;
  const i = raw.indexOf(".");
  if (i <= 0) return null;
  const id = raw.slice(0, i);
  const secret = raw.slice(i + 1);
  if (!id || !secret) return null;
  return { id, secret };
}

export async function createRefreshSession(
  env: Env,
  userId: string,
): Promise<{ cookieValue: string; expiresAt: Date }> {
  const id = randomUUID();
  const secret = randomBytes(32).toString("hex");
  const cookieValue = `${id}.${secret}`;
  const tokenHash = await hashPassword(cookieValue, env);
  const expiresAt = new Date(Date.now() + env.REFRESH_TOKEN_TTL * 1000);

  await prisma.refreshToken.create({
    data: {
      id,
      userId,
      tokenHash,
      expiresAt,
    },
  });

  return { cookieValue, expiresAt };
}

export async function validateRefreshCookie(
  cookieRaw: string | undefined,
): Promise<{ userId: string; refreshId: string } | null> {
  const parsed = parseRefreshCookie(cookieRaw);
  if (!parsed) return null;
  const row = await prisma.refreshToken.findUnique({
    where: { id: parsed.id },
  });
  if (!row || row.revokedAt || row.expiresAt < new Date()) {
    return null;
  }
  const full = `${parsed.id}.${parsed.secret}`;
  if (!(await verifyPassword(full, row.tokenHash))) {
    return null;
  }
  return { userId: row.userId, refreshId: row.id };
}

export async function revokeRefreshSession(refreshId: string): Promise<void> {
  await prisma.refreshToken.updateMany({
    where: { id: refreshId },
    data: { revokedAt: new Date() },
  });
}
