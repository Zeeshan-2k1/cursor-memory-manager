import { describe, it, expect, vi, beforeAll, afterAll, beforeEach } from "vitest";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StreamableHTTPClientTransport } from "@modelcontextprotocol/sdk/client/streamableHttp.js";
import type { Queue } from "bullmq";
import { prisma } from "../src/lib/prisma.js";
import { loadEnv } from "../src/config/env.js";
import { buildApp } from "../src/app.js";
import { createApiKeyForUser } from "../src/services/api-keys.js";
import type { IngestJobData } from "../src/services/ingestion/queue.js";
import { mergeCrossServiceRetrieve, semanticRetrieve } from "../src/services/retrieval/search.js";

const env = loadEnv();

vi.mock("../src/services/retrieval/search.js", () => ({
  semanticRetrieve: vi.fn(),
  mergeCrossServiceRetrieve: vi.fn(),
}));

const semanticRetrieveMock = vi.mocked(semanticRetrieve);
const mergeCrossServiceRetrieveMock = vi.mocked(mergeCrossServiceRetrieve);

describe("MCP /mcp (integration)", () => {
  let app: Awaited<ReturnType<typeof buildApp>>;
  let baseUrl: string;
  let ownerId: string;
  let otherUserId: string;
  let orgId: string;
  let projectAId: string;
  let projectBId: string;
  let apiKey: string;
  let otherKey: string;

  beforeAll(async () => {
    semanticRetrieveMock.mockResolvedValue({
      entries: [
        {
          id: "e1",
          type: "decision",
          title: "T",
          body: "B",
          tags: ["x"],
          score: 0.9,
        },
      ],
    });
    mergeCrossServiceRetrieveMock.mockResolvedValue({
      entries: [
        {
          id: "m1",
          type: "gotcha",
          title: "c",
          body: "d",
          tags: [],
          score: 0.7,
        },
      ],
    });

    const suffix = `${Date.now()}`;
    const org = await prisma.organization.create({
      data: { name: "MCP Org", slug: `mcp-org-${suffix}` },
    });
    orgId = org.id;

    const owner = await prisma.user.create({
      data: { email: `mcp-owner-${suffix}@example.com`, passwordHash: "x" },
    });
    ownerId = owner.id;

    const other = await prisma.user.create({
      data: { email: `mcp-other-${suffix}@example.com`, passwordHash: "x" },
    });
    otherUserId = other.id;

    const pa = await prisma.project.create({
      data: {
        name: "Proj A",
        slug: `mcp-pa-${suffix}`,
        organizationId: orgId,
        createdById: ownerId,
        webhookSecret: "ws",
        gitRemoteUrl: "https://github.com/acme/service-a",
      },
    });
    projectAId = pa.id;

    const pb = await prisma.project.create({
      data: {
        name: "Proj B",
        slug: `mcp-pb-${suffix}`,
        organizationId: orgId,
        createdById: ownerId,
        webhookSecret: "ws",
      },
    });
    projectBId = pb.id;

    await prisma.projectMembership.create({
      data: { userId: ownerId, projectId: projectAId, role: "DEVELOPER" },
    });
    await prisma.projectMembership.create({
      data: { userId: ownerId, projectId: projectBId, role: "DEVELOPER" },
    });

    const k = await createApiKeyForUser(env, ownerId, {
      label: "mcp",
      scopes: ["mcp:read"],
      keyType: "dev",
    });
    apiKey = k.key;

    const k2 = await createApiKeyForUser(env, otherUserId, {
      label: "mcp2",
      scopes: ["mcp:read"],
      keyType: "dev",
    });
    otherKey = k2.key;

    app = await buildApp(env, {} as Queue<IngestJobData>);
    await app.listen({ port: 0, host: "127.0.0.1" });
    const addr = app.server.address();
    if (!addr || typeof addr === "string") throw new Error("no address");
    baseUrl = `http://127.0.0.1:${addr.port}`;
  });

  afterAll(async () => {
    await app?.close();
    await prisma.apiKey.deleteMany({ where: { userId: { in: [ownerId, otherUserId] } } });
    await prisma.projectMembership.deleteMany({
      where: { projectId: { in: [projectAId, projectBId] } },
    });
    await prisma.project.deleteMany({ where: { id: { in: [projectAId, projectBId] } } });
    await prisma.user.deleteMany({ where: { id: { in: [ownerId, otherUserId] } } });
    await prisma.organization.delete({ where: { id: orgId } });
    await prisma.$disconnect();
  });

  beforeEach(() => {
    vi.clearAllMocks();
    semanticRetrieveMock.mockResolvedValue({
      entries: [
        {
          id: "e1",
          type: "decision",
          title: "T",
          body: "B",
          tags: ["x"],
          score: 0.9,
        },
      ],
    });
    mergeCrossServiceRetrieveMock.mockResolvedValue({
      entries: [
        {
          id: "m1",
          type: "gotcha",
          title: "c",
          body: "d",
          tags: [],
          score: 0.7,
        },
      ],
    });
  });

  async function mcpClient(key: string, extraHeaders?: Record<string, string>) {
    const transport = new StreamableHTTPClientTransport(new URL(`${baseUrl}/mcp`), {
      requestInit: {
        headers: {
          Authorization: `Bearer ${key}`,
          ...extraHeaders,
        },
      },
    });
    const client = new Client({ name: "vitest", version: "1.0.0" });
    await client.connect(transport);
    return client;
  }

  it("returns 401 without API key", async () => {
    const res = await fetch(`${baseUrl}/mcp`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        jsonrpc: "2.0",
        id: 1,
        method: "initialize",
        params: {},
      }),
    });
    expect(res.status).toBe(401);
  });

  it("list_projects returns only projects the user can access", async () => {
    const client = await mcpClient(apiKey);
    const r = await client.callTool({ name: "list_projects", arguments: {} });
    expect(r.isError).not.toBe(true);
    const text = (r.content as { type: string; text: string }[]).find((c) => c.type === "text")?.text;
    expect(text).toBeTruthy();
    const data = JSON.parse(text!) as { projects: { id: string }[] };
    const ids = new Set(data.projects.map((p) => p.id));
    expect(ids.has(projectAId)).toBe(true);
    expect(ids.has(projectBId)).toBe(true);
    await client.close();
  });

  it("get_decisions passes memoryTypes decision to semanticRetrieve", async () => {
    const client = await mcpClient(apiKey);
    await client.callTool({
      name: "get_decisions",
      arguments: { topic: "auth", project_id: projectAId },
    });
    expect(semanticRetrieveMock).toHaveBeenCalledWith(
      env,
      expect.objectContaining({
        projectId: projectAId,
        query: "auth",
        memoryTypes: ["decision"],
      }),
    );
    await client.close();
  });

  it("get_pitfalls passes gotcha and constraint types", async () => {
    const client = await mcpClient(apiKey);
    await client.callTool({
      name: "get_pitfalls",
      arguments: { topic: "db", project_id: projectAId },
    });
    expect(semanticRetrieveMock).toHaveBeenCalledWith(
      env,
      expect.objectContaining({
        memoryTypes: ["gotcha", "constraint"],
      }),
    );
    await client.close();
  });

  it("get_cross_service_context calls merge with authorized project ids", async () => {
    const client = await mcpClient(apiKey);
    await client.callTool({
      name: "get_cross_service_context",
      arguments: { query: "q", service_ids: [projectAId, projectBId] },
    });
    expect(mergeCrossServiceRetrieveMock).toHaveBeenCalledWith(
      env,
      expect.objectContaining({
        projectIds: [projectAId, projectBId],
        query: "q",
      }),
    );
    await client.close();
  });

  it("get_cross_service_context fails when user lacks access to a project", async () => {
    const client = await mcpClient(otherKey);
    const r = await client.callTool({
      name: "get_cross_service_context",
      arguments: { query: "q", service_ids: [projectAId] },
    });
    expect(r.isError).toBe(true);
    await client.close();
  });

  it("resolves project from X-CMM-Git-Remote when project_id omitted", async () => {
    const client = await mcpClient(apiKey, {
      "x-cmm-git-remote": "git@github.com:acme/service-a.git",
    });
    await client.callTool({
      name: "get_context",
      arguments: { query: "hello" },
    });
    expect(semanticRetrieveMock).toHaveBeenCalledWith(
      env,
      expect.objectContaining({ projectId: projectAId, query: "hello" }),
    );
    await client.close();
  });

  it("explain_repo returns structured stub", async () => {
    const client = await mcpClient(apiKey);
    const r = await client.callTool({
      name: "explain_repo",
      arguments: { project_id: projectAId },
    });
    expect(r.isError).not.toBe(true);
    const text = (r.content as { type: string; text: string }[]).find((c) => c.type === "text")?.text;
    const data = JSON.parse(text!) as { stub: boolean; projectId: string };
    expect(data.stub).toBe(true);
    expect(data.projectId).toBe(projectAId);
    await client.close();
  });
});
