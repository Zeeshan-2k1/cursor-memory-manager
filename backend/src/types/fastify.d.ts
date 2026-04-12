import type { ProjectRole } from "../lib/prisma-types.js";

declare module "fastify" {
  interface FastifyRequest {
    userId?: string;
    apiKeyId?: string;
    authMethod?: "jwt" | "api_key";
    /** Set when JWT or API key resolves a user; used for RBAC */
    effectiveUserId?: string;
    /** Optional project id for scoped routes (from params/body) */
    projectScopeId?: string;
  }
}

export type ProjectRoleType = ProjectRole;
