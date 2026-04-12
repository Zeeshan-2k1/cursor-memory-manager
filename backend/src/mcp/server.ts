import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { z } from "zod";
import type { Env } from "../config/env.js";
import type { MemoryType } from "../lib/prisma-types.js";
import { explainProjectForUser } from "../services/explain/project.js";
import { listProjectsForUser } from "../services/projects/list-accessible.js";
import { requireProjectRole } from "../services/rbac.js";
import { mergeCrossServiceRetrieve, semanticRetrieve } from "../services/retrieval/search.js";
import { resolveProjectIdOrError } from "./project-resolution.js";

export type McpRequestContext = {
  userId: string;
  gitRemoteHeader: string | undefined;
};

function toolErr(message: string) {
  return {
    content: [{ type: "text" as const, text: message }],
    isError: true as const,
  };
}

function toolJson(data: unknown) {
  return {
    content: [{ type: "text" as const, text: JSON.stringify(data) }],
  };
}

function mapEntriesForMcp(
  entries: Array<{ type: MemoryType; title: string; body: string; tags: string[] }>,
) {
  return entries.map((e) => ({
    type: e.type,
    title: e.title,
    body: e.body,
    tags: e.tags,
  }));
}

export function createCmmMcpServer(env: Env, ctx: McpRequestContext): McpServer {
  const { userId, gitRemoteHeader } = ctx;

  const server = new McpServer(
    { name: "cmm", version: "0.1.0" },
    { instructions: "Cursor Memory Manager — semantic retrieval and project tools (API key auth)." },
  );

  server.registerTool(
    "get_context",
    {
      description: "Top-K semantic retrieval over approved project memory.",
      inputSchema: {
        query: z.string().min(1).describe("Search query"),
        project_id: z.string().uuid().optional().describe("Project UUID; omit if using git remote header"),
        top_k: z.number().int().min(1).max(50).optional().describe("Number of entries (default 8)"),
      },
    },
    async (args) => {
      const resolved = await resolveProjectIdOrError(userId, args.project_id, gitRemoteHeader);
      if (!resolved.ok) return toolErr(resolved.message);
      const role = await requireProjectRole(userId, resolved.projectId, "VIEWER");
      if (!role.ok) return toolErr(role.status === 404 ? "Project not found." : "Forbidden.");

      const topK = args.top_k ?? 8;
      const result = await semanticRetrieve(env, {
        projectId: resolved.projectId,
        query: args.query,
        topK,
      });
      return toolJson({ entries: mapEntriesForMcp(result.entries) });
    },
  );

  server.registerTool(
    "get_decisions",
    {
      description: "Semantic retrieval filtered to decision-type memory.",
      inputSchema: {
        topic: z.string().min(1).describe("Topic / search query"),
        project_id: z.string().uuid().optional(),
      },
    },
    async (args) => {
      const resolved = await resolveProjectIdOrError(userId, args.project_id, gitRemoteHeader);
      if (!resolved.ok) return toolErr(resolved.message);
      const role = await requireProjectRole(userId, resolved.projectId, "VIEWER");
      if (!role.ok) return toolErr(role.status === 404 ? "Project not found." : "Forbidden.");

      const result = await semanticRetrieve(env, {
        projectId: resolved.projectId,
        query: args.topic,
        topK: 8,
        memoryTypes: ["decision"],
      });
      return toolJson({ entries: mapEntriesForMcp(result.entries) });
    },
  );

  server.registerTool(
    "get_pitfalls",
    {
      description: "Semantic retrieval for gotchas and constraints.",
      inputSchema: {
        topic: z.string().min(1),
        project_id: z.string().uuid().optional(),
      },
    },
    async (args) => {
      const resolved = await resolveProjectIdOrError(userId, args.project_id, gitRemoteHeader);
      if (!resolved.ok) return toolErr(resolved.message);
      const role = await requireProjectRole(userId, resolved.projectId, "VIEWER");
      if (!role.ok) return toolErr(role.status === 404 ? "Project not found." : "Forbidden.");

      const result = await semanticRetrieve(env, {
        projectId: resolved.projectId,
        query: args.topic,
        topK: 8,
        memoryTypes: ["gotcha", "constraint"],
      });
      return toolJson({ entries: mapEntriesForMcp(result.entries) });
    },
  );

  server.registerTool(
    "get_cross_service_context",
    {
      description: "Retrieve and merge ranked memory across multiple projects (services).",
      inputSchema: {
        query: z.string().min(1),
        service_ids: z.array(z.string().uuid()).min(1).describe("Project UUIDs to search"),
        top_k: z.number().int().min(1).max(50).optional(),
      },
    },
    async (args) => {
      for (const pid of args.service_ids) {
        const role = await requireProjectRole(userId, pid, "VIEWER");
        if (!role.ok) {
          return toolErr(role.status === 404 ? `Project not found: ${pid}.` : `Forbidden for project ${pid}.`);
        }
      }
      const result = await mergeCrossServiceRetrieve(env, {
        projectIds: args.service_ids,
        query: args.query,
        topK: args.top_k,
      });
      return toolJson({ entries: mapEntriesForMcp(result.entries) });
    },
  );

  server.registerTool(
    "explain_repo",
    {
      description: "Structured onboarding summary for a project (Explain This Repo).",
      inputSchema: {
        project_id: z.string().uuid().optional(),
        regenerate: z.boolean().optional(),
      },
    },
    async (args) => {
      const resolved = await resolveProjectIdOrError(userId, args.project_id, gitRemoteHeader);
      if (!resolved.ok) return toolErr(resolved.message);
      const can = await requireProjectRole(userId, resolved.projectId, "VIEWER");
      if (!can.ok) return toolErr(can.status === 404 ? "Project not found." : "Forbidden.");

      const summary = await explainProjectForUser(env, userId, resolved.projectId, {
        regenerate: args.regenerate,
      });
      return toolJson(summary);
    },
  );

  server.registerTool(
    "list_projects",
    {
      description: "List projects the authenticated developer can access.",
    },
    async () => {
      const projects = await listProjectsForUser(userId);
      return toolJson({
        projects: projects.map((p) => ({
          id: p.id,
          name: p.name,
          slug: p.slug,
          description: p.description,
          organizationId: p.organizationId,
        })),
      });
    },
  );

  return server;
}
