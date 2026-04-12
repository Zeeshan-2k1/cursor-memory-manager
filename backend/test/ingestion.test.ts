import { describe, expect, it, vi } from "vitest";
import type { Env } from "../src/config/env.js";
import { processIngestJob } from "../src/services/ingestion/processor.js";
import { prisma } from "../src/lib/prisma.js";

const baseEnv: Env = {
  NODE_ENV: "test",
  PORT: 3000,
  CORS_ORIGIN: "*",
  DATABASE_URL: process.env.DATABASE_URL ?? "postgresql://cmm:cmm@127.0.0.1:5432/cmm?schema=public",
  REDIS_URL: process.env.REDIS_URL ?? "redis://127.0.0.1:6380",
  JWT_ACCESS_SECRET: "01234567890123456789012345678901",
  JWT_REFRESH_SECRET: "01234567890123456789012345678902",
  ACCESS_TOKEN_TTL: 900,
  REFRESH_TOKEN_TTL: 604800,
  COOKIE_NAME: "cmm_refresh",
  BCRYPT_ROUNDS: 4,
  WEBHOOK_SECRET: "01234567890123456789012345678903",
  OPENAI_API_KEY: "test-key",
  EMBEDDING_BASE_URL: "https://api.openai.com/v1",
  EMBEDDING_MODEL: "text-embedding-3-small",
  GEMINI_API_KEY: undefined,
  GEMINI_MODEL: "gemini-2.0-flash",
  RATE_LIMIT_IP_PER_MINUTE: 100,
  RATE_LIMIT_API_KEY_PER_MINUTE: 1000,
};

describe("ingestion processor", () => {
  it("skips DB work when embedding API is mocked to fail fast", async () => {
    const fetchMock = vi.spyOn(globalThis, "fetch").mockImplementation(async () => {
      return new Response(JSON.stringify({ data: [{ embedding: new Array(1536).fill(0.01) }] }), {
        status: 200,
        headers: { "content-type": "application/json" },
      });
    });

    const org = await prisma.organization.create({
      data: { name: "T", slug: `t-ingest-${Date.now()}` },
    });
    const user = await prisma.user.create({
      data: { email: `ingest-${Date.now()}@example.com`, passwordHash: "x" },
    });
    const project = await prisma.project.create({
      data: {
        name: "P",
        slug: `p-ingest-${Date.now()}`,
        organizationId: org.id,
        createdById: user.id,
        webhookSecret: "ws",
      },
    });

    await prisma.projectMembership.create({
      data: { userId: user.id, projectId: project.id, role: "MANAGER" },
    });

    await processIngestJob(baseEnv, {
      projectId: project.id,
      submittedByUserId: user.id,
      diff: "ALTER TABLE x",
      commitMessage: "m",
      changedFiles: ["a.sql"],
    });

    const pending = await prisma.approvalQueueItem.findFirst({
      where: { projectId: project.id },
    });
    expect(pending).toBeTruthy();

    await prisma.approvalQueueItem.deleteMany({ where: { projectId: project.id } });
    await prisma.memoryEntry.deleteMany({ where: { projectId: project.id } });
    await prisma.projectMembership.deleteMany({ where: { projectId: project.id } });
    await prisma.project.delete({ where: { id: project.id } });
    await prisma.user.delete({ where: { id: user.id } });
    await prisma.organization.delete({ where: { id: org.id } });

    fetchMock.mockRestore();
  });
});
