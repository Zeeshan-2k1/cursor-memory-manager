import jwt from "jsonwebtoken";
import type { Env } from "../config/env.js";

export type AccessTokenPayload = {
  sub: string;
  typ: "access";
};

export function signAccessToken(env: Env, userId: string): string {
  const payload: AccessTokenPayload = { sub: userId, typ: "access" };
  return jwt.sign(payload, env.JWT_ACCESS_SECRET, {
    expiresIn: env.ACCESS_TOKEN_TTL,
    algorithm: "HS256",
  });
}

export function verifyAccessToken(env: Env, token: string): AccessTokenPayload {
  const decoded = jwt.verify(token, env.JWT_ACCESS_SECRET, {
    algorithms: ["HS256"],
  });
  if (typeof decoded !== "object" || decoded === null) {
    throw new Error("Invalid token payload");
  }
  const sub = (decoded as { sub?: string }).sub;
  const typ = (decoded as { typ?: string }).typ;
  if (!sub || typ !== "access") {
    throw new Error("Invalid access token");
  }
  return { sub, typ: "access" };
}
