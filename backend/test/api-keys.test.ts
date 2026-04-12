import { describe, expect, it, beforeAll, afterAll } from "vitest";
import { prisma } from "../src/lib/prisma.js";
import { loadEnv } from "../src/config/env.js";
import { createApiKeyForUser } from "../src/services/api-keys.js";
import { verifyApiKey } from "../src/lib/bcrypt.js";
import { API_KEY_PREFIX_LENGTH } from "../src/constants.js";

const env = loadEnv();

describe("API keys (integration)", () => {
  let userId: string;

  beforeAll(async () => {
    await prisma.user.deleteMany({ where: { email: "keys-test@example.com" } });
    const u = await prisma.user.create({
      data: {
        email: "keys-test@example.com",
        passwordHash: "x",
      },
    });
    userId = u.id;
  });

  afterAll(async () => {
    await prisma.apiKey.deleteMany({ where: { userId } });
    await prisma.user.deleteMany({ where: { id: userId } });
    await prisma.$disconnect();
  });

  it("stores hash and validates with bcrypt; prefix is first 8 chars", async () => {
    const created = await createApiKeyForUser(env, userId, {
      label: "test",
      scopes: ["mcp:read"],
      keyType: "dev",
    });
    expect(created.key.startsWith("cmm_dev_sk_")).toBe(true);
    expect(created.key.slice(0, API_KEY_PREFIX_LENGTH)).toBe(
      (await prisma.apiKey.findFirst({ where: { id: created.id } }))?.keyPrefix,
    );

    const row = await prisma.apiKey.findFirst({ where: { id: created.id } });
    expect(row).toBeTruthy();
    const ok = await verifyApiKey(created.key, row!.keyHash);
    expect(ok).toBe(true);

    await prisma.apiKey.update({
      where: { id: created.id },
      data: { isActive: false, revokedAt: new Date() },
    });
    const revoked = await prisma.apiKey.findFirst({ where: { id: created.id } });
    expect(revoked?.isActive).toBe(false);
  });
});
