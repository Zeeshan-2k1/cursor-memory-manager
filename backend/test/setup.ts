import { resetEnvCache, loadEnv } from "../src/config/env.js";

process.env.DATABASE_URL =
  process.env.DATABASE_URL ?? "postgresql://cmm:cmm@127.0.0.1:5432/cmm?schema=public";
process.env.REDIS_URL = process.env.REDIS_URL ?? "redis://127.0.0.1:6380";
process.env.JWT_ACCESS_SECRET = process.env.JWT_ACCESS_SECRET ?? "01234567890123456789012345678901";
process.env.JWT_REFRESH_SECRET = process.env.JWT_REFRESH_SECRET ?? "01234567890123456789012345678902";
process.env.WEBHOOK_SECRET = process.env.WEBHOOK_SECRET ?? "01234567890123456789012345678903";
process.env.NODE_ENV = "test";

resetEnvCache();
loadEnv();
