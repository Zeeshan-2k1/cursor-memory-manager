import type { FastifyInstance } from "fastify";
import type { Env } from "../../config/env.js";
import { verifyAccessToken } from "../../lib/jwt.js";
import { subscribeApprovals } from "../../services/approval-events.js";
import { userCanAccessProject } from "../../services/rbac.js";

/**
 * WebSocket: ws://host/api/v1/ws/approvals?projectId=uuid&token=access_jwt
 * Emits JSON messages when the approval queue changes for that project.
 */
export async function registerApprovalWebSocket(app: FastifyInstance, env: Env): Promise<void> {
  app.get("/api/v1/ws/approvals", { websocket: true }, (socket, req) => {
    const url = new URL(req.url, "http://localhost");
    const projectId = url.searchParams.get("projectId");
    const token = url.searchParams.get("token");
    if (!projectId || !token) {
      socket.close(4400, "missing_project_or_token");
      return;
    }
    let userId: string;
    try {
      const payload = verifyAccessToken(env, token);
      userId = payload.sub;
    } catch {
      socket.close(4401, "invalid_token");
      return;
    }
    void (async () => {
      const can = await userCanAccessProject(userId, projectId);
      if (!can) {
        socket.close(4403, "forbidden");
        return;
      }
      const send = (msg: object) => {
        try {
          socket.send(JSON.stringify(msg));
        } catch {
          /* closed */
        }
      };
      const unsubscribe = subscribeApprovals(projectId, (message) => {
        send(message);
      });
      socket.on("close", () => {
        unsubscribe();
      });
      send({ type: "subscribed", projectId });
    })();
  });
}
