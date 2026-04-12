import type { FastifyInstance } from "fastify";
import type { Env } from "../../config/env.js";
import { authenticateApiKey } from "../../middleware/auth-api-key.js";
import { authenticateJwt } from "../../middleware/auth-jwt.js";
import { authenticateJwtOrApiKey } from "../../middleware/auth-dual.js";
import { signAccessToken } from "../../lib/jwt.js";
import { hashPassword, verifyPassword } from "../../lib/bcrypt.js";
import { prisma } from "../../lib/prisma.js";
import {
  createRefreshSession,
  revokeRefreshSession,
  validateRefreshCookie,
} from "../../services/auth/refresh-token.js";
import {
  apiKeyIdParamSchema,
  createApiKeyBodySchema,
  loginBodySchema,
  registerBodySchema,
} from "../../schemas/auth.js";
import { createApiKeyForUser } from "../../services/api-keys.js";
import { listOrganizationsWhereUserCanCreateProject } from "../../services/rbac.js";

function isOpenRegistrationEnabled(env: Env): boolean {
  if (env.ALLOW_OPEN_REGISTRATION !== undefined) {
    return env.ALLOW_OPEN_REGISTRATION === "true";
  }
  return env.NODE_ENV === "development";
}

export async function registerAuthRoutes(app: FastifyInstance, env: Env): Promise<void> {
  app.post("/api/v1/auth/register", async (req, reply) => {
    if (!isOpenRegistrationEnabled(env)) {
      reply.code(403).send({ error: "Registration is disabled" });
      return;
    }
    const parsed = registerBodySchema.safeParse(req.body);
    if (!parsed.success) {
      reply.code(400).send({ error: "Validation failed", details: parsed.error.flatten() });
      return;
    }
    const email = parsed.data.email.toLowerCase();
    const existing = await prisma.user.findUnique({ where: { email } });
    if (existing) {
      reply.code(409).send({ error: "An account with this email already exists" });
      return;
    }
    const passwordHash = await hashPassword(parsed.data.password, env);
    const user = await prisma.user.create({
      data: { email, passwordHash },
    });

    const accessToken = signAccessToken(env, user.id);
    const { cookieValue, expiresAt } = await createRefreshSession(env, user.id);

    reply.setCookie(env.COOKIE_NAME, cookieValue, {
      httpOnly: true,
      path: "/",
      maxAge: env.REFRESH_TOKEN_TTL,
      sameSite: "lax",
      secure: env.NODE_ENV === "production",
    });

    reply.code(201).send({
      accessToken,
      expiresIn: env.ACCESS_TOKEN_TTL,
      refreshExpiresAt: expiresAt.toISOString(),
    });
  });

  app.get("/api/v1/auth/me", async (req, reply) => {
    if (!(await authenticateJwtOrApiKey(env, req, reply))) return;
    const userId = req.effectiveUserId!;
    const user = await prisma.user.findUnique({
      where: { id: userId },
      select: { id: true, email: true, isSuperAdmin: true },
    });
    if (!user) {
      reply.code(404).send({ error: "Not found" });
      return;
    }
    const creatableOrganizations = await listOrganizationsWhereUserCanCreateProject(userId);
    reply.send({ user, creatableOrganizations });
  });

  /** Revoke the API key used on this request (CLI logout). */
  app.post("/api/v1/auth/api-key/revoke-self", async (req, reply) => {
    if (!(await authenticateApiKey(env, req, reply))) return;
    const id = req.apiKeyId!;
    await prisma.apiKey.update({
      where: { id },
      data: { isActive: false, revokedAt: new Date() },
    });
    reply.send({ ok: true });
  });

  app.post("/api/v1/auth/login", async (req, reply) => {
    const parsed = loginBodySchema.safeParse(req.body);
    if (!parsed.success) {
      reply.code(400).send({ error: "Validation failed", details: parsed.error.flatten() });
      return;
    }
    const { email, password } = parsed.data;
    const user = await prisma.user.findUnique({ where: { email: email.toLowerCase() } });
    if (!user) {
      reply.code(401).send({ error: "Invalid credentials" });
      return;
    }
    const ok = await verifyPassword(password, user.passwordHash);
    if (!ok) {
      reply.code(401).send({ error: "Invalid credentials" });
      return;
    }

    const accessToken = signAccessToken(env, user.id);
    const { cookieValue, expiresAt } = await createRefreshSession(env, user.id);

    reply.setCookie(env.COOKIE_NAME, cookieValue, {
      httpOnly: true,
      path: "/",
      maxAge: env.REFRESH_TOKEN_TTL,
      sameSite: "lax",
      secure: env.NODE_ENV === "production",
    });

    reply.send({
      accessToken,
      expiresIn: env.ACCESS_TOKEN_TTL,
      refreshExpiresAt: expiresAt.toISOString(),
    });
  });

  app.post("/api/v1/auth/refresh", async (req, reply) => {
    const raw = req.cookies[env.COOKIE_NAME];
    const session = await validateRefreshCookie(raw);
    if (!session) {
      reply.code(401).send({ error: "Unauthorized" });
      return;
    }
    const accessToken = signAccessToken(env, session.userId);
    reply.send({ accessToken, expiresIn: env.ACCESS_TOKEN_TTL });
  });

  app.post("/api/v1/auth/logout", async (req, reply) => {
    const raw = req.cookies[env.COOKIE_NAME];
    const session = await validateRefreshCookie(raw);
    if (session) {
      await revokeRefreshSession(session.refreshId);
    }
    reply.clearCookie(env.COOKIE_NAME, { path: "/" });
    reply.send({ ok: true });
  });

  app.post("/api/v1/auth/keys", async (req, reply) => {
    if (!(await authenticateJwt(env, req, reply))) return;
    const parsed = createApiKeyBodySchema.safeParse(req.body ?? {});
    if (!parsed.success) {
      reply.code(400).send({ error: "Validation failed", details: parsed.error.flatten() });
      return;
    }
    const userId = req.effectiveUserId!;
    const body = parsed.data;
    const created = await createApiKeyForUser(env, userId, {
      label: body.label,
      scopes: body.scopes ?? [],
      keyType: body.keyType,
    });
    reply.code(201).send({
      id: created.id,
      key: created.key,
      label: created.label,
    });
  });

  app.get("/api/v1/auth/keys", async (req, reply) => {
    if (!(await authenticateJwt(env, req, reply))) return;
    const userId = req.effectiveUserId!;
    const keys = await prisma.apiKey.findMany({
      where: { userId, revokedAt: null },
      select: {
        id: true,
        keyPrefix: true,
        label: true,
        lastUsedAt: true,
        createdAt: true,
        scopes: true,
        isActive: true,
      },
      orderBy: { createdAt: "desc" },
    });
    reply.send({ keys });
  });

  app.delete("/api/v1/auth/keys/:id", async (req, reply) => {
    if (!(await authenticateJwt(env, req, reply))) return;
    const parsed = apiKeyIdParamSchema.safeParse(req.params);
    if (!parsed.success) {
      reply.code(400).send({ error: "Validation failed", details: parsed.error.flatten() });
      return;
    }
    const userId = req.effectiveUserId!;
    const res = await prisma.apiKey.updateMany({
      where: { id: parsed.data.id, userId },
      data: { isActive: false, revokedAt: new Date() },
    });
    if (res.count === 0) {
      reply.code(404).send({ error: "Not found" });
      return;
    }
    reply.send({ ok: true });
  });
}
