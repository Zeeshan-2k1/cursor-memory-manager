import type { FastifyInstance } from "fastify";
import { StreamableHTTPServerTransport } from "@modelcontextprotocol/sdk/server/streamableHttp.js";
import type { Env } from "../../config/env.js";
import { authenticateApiKey } from "../../middleware/auth-api-key.js";
import { createCmmMcpServer } from "../../mcp/server.js";
import { MCP_GIT_REMOTE_HEADER } from "../../mcp/project-resolution.js";

function headerString(
  headers: Record<string, string | string[] | undefined>,
  name: string,
): string | undefined {
  const v = headers[name];
  if (typeof v === "string") return v;
  if (Array.isArray(v) && v.length > 0) return v[0];
  return undefined;
}

export async function registerMcpRoutes(app: FastifyInstance, env: Env): Promise<void> {
  app.route({
    method: ["GET", "POST", "DELETE", "OPTIONS"],
    url: "/mcp",
    handler: async (req, reply) => {
      if (req.method === "OPTIONS") {
        reply.code(204).send();
        return;
      }

      if (!(await authenticateApiKey(env, req, reply))) {
        return;
      }

      const userId = req.effectiveUserId!;
      const gitRemoteHeader = headerString(req.headers as Record<string, string | string[] | undefined>, MCP_GIT_REMOTE_HEADER);

      reply.hijack();
      const transport = new StreamableHTTPServerTransport({
        sessionIdGenerator: undefined,
      });
      const mcpServer = createCmmMcpServer(env, { userId, gitRemoteHeader });

      await mcpServer.connect(transport);

      try {
        await transport.handleRequest(
          req.raw,
          reply.raw,
          req.method === "POST" ? (req.body as unknown) : undefined,
        );
      } finally {
        await transport.close();
        await mcpServer.close();
      }
    },
  });
}
