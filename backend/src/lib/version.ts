import { readFileSync } from "fs";
import { dirname, join } from "path";
import { fileURLToPath } from "url";

let cached: string | null = null;

/** Package version from backend/package.json (for /api/v1/agent/config). */
export function getBackendVersion(): string {
  if (cached) return cached;
  try {
    const dir = dirname(fileURLToPath(import.meta.url));
    const pkgPath = join(dir, "../../package.json");
    const raw = readFileSync(pkgPath, "utf8");
    const pkg = JSON.parse(raw) as { version?: string };
    cached = typeof pkg.version === "string" ? pkg.version : "0.0.0";
  } catch {
    cached = "0.0.0";
  }
  return cached;
}
