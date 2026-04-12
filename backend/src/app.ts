import Fastify from "fastify";
import cookie from "@fastify/cookie";
import cors from "@fastify/cors";
import websocket from "@fastify/websocket";
import type { Queue } from "bullmq";
import type { Env } from "./config/env.js";
import { getFastifyLoggerOptions } from "./lib/logger.js";
import { attachIpRateLimit } from "./middleware/rate-limit.js";
import { registerAuthRoutes } from "./routes/v1/auth.js";
import { registerDeviceAuthRoutes } from "./routes/v1/device-auth.js";
import { registerAgentConfigRoutes } from "./routes/v1/agent-config.js";
import { registerIngestRoutes } from "./routes/v1/ingest.js";
import { registerRetrieveRoutes } from "./routes/v1/retrieve.js";
import { registerProjectRoutes } from "./routes/v1/projects.js";
import { registerMemoryRoutes } from "./routes/v1/memory.js";
import { registerApprovalRoutes } from "./routes/v1/approvals.js";
import { registerSourceRoutes } from "./routes/v1/sources.js";
import { registerDependencyRoutes } from "./routes/v1/dependencies.js";
import { registerExplainRoutes } from "./routes/v1/explain.js";
import { registerUserRoutes } from "./routes/v1/users.js";
import { registerMcpRoutes } from "./routes/v1/mcp.js";
import { registerApprovalWebSocket } from "./routes/v1/ws-approvals.js";
import type { IngestJobData } from "./services/ingestion/queue.js";

export async function buildApp(env: Env, ingestQueue: Queue<IngestJobData>) {
  const app = Fastify({ logger: getFastifyLoggerOptions(env) });

  await app.register(cors, {
    origin: env.CORS_ORIGIN === "*" ? true : env.CORS_ORIGIN.split(",").map((s) => s.trim()),
    credentials: true,
    allowedHeaders: [
      "Content-Type",
      "Authorization",
      "mcp-session-id",
      "Last-Event-ID",
      "mcp-protocol-version",
      "x-cmm-git-remote",
    ],
  });

  await app.register(cookie);
  await app.register(websocket);

  attachIpRateLimit(app, env);

  app.get("/health", async () => ({ ok: true }));

  await registerAuthRoutes(app, env);
  await registerDeviceAuthRoutes(app, env);
  await registerAgentConfigRoutes(app, env);
  await registerIngestRoutes(app, env, ingestQueue);
  await registerRetrieveRoutes(app, env);
  await registerProjectRoutes(app, env);
  await registerMemoryRoutes(app, env);
  await registerApprovalRoutes(app, env);
  await registerSourceRoutes(app, env);
  await registerDependencyRoutes(app, env);
  await registerExplainRoutes(app, env);
  await registerUserRoutes(app, env);
  await registerMcpRoutes(app, env);
  await registerApprovalWebSocket(app, env);

  return app;
}
