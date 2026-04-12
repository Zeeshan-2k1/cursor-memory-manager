import "dotenv/config";
import { defineConfig, env } from "prisma/config";

/**
 * Prisma ORM 7+: DB URL for CLI (migrate, introspect) lives here, not in schema.prisma.
 * @see https://pris.ly/d/config-datasource
 */
export default defineConfig({
  schema: "prisma/schema.prisma",
  migrations: {
    path: "prisma/migrations",
  },
  datasource: {
    url: env("DATABASE_URL"),
  },
});
