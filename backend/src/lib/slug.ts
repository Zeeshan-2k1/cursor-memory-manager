import { randomBytes } from "crypto";
import { prisma } from "./prisma.js";

export function slugifyProjectName(name: string): string {
  const s = name
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 80);
  return s.length > 0 ? s : "project";
}

/** Ensure globally unique project slug in DB. */
export async function allocateUniqueProjectSlug(base: string): Promise<string> {
  let candidate = base;
  for (let i = 0; i < 20; i++) {
    const exists = await prisma.project.findUnique({ where: { slug: candidate } });
    if (!exists) {
      return candidate;
    }
    const suffix = randomBytes(3).toString("hex");
    candidate = `${base}-${suffix}`.slice(0, 200);
  }
  return `${base}-${randomBytes(8).toString("hex")}`.slice(0, 200);
}
