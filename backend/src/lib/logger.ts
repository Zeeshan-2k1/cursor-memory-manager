import type { Env } from "../config/env.js";

/**
 * Options object for Fastify's built-in Pino integration (Fastify 5+ does not accept a raw `pino()` instance here).
 */
export function getFastifyLoggerOptions(env: Env) {
  return {
    level: env.NODE_ENV === "development" ? ("debug" as const) : ("info" as const),
    transport:
      env.NODE_ENV === "development"
        ? { target: "pino-pretty", options: { colorize: true } }
        : undefined,
  };
}
