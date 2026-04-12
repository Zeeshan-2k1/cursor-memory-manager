import type { MemoryType } from "../../lib/prisma-types.js";
import type { Env } from "../../config/env.js";
import { prisma } from "../../lib/prisma.js";
import { embedText, vectorLiteral } from "../ingestion/embeddings.js";
import { compositeScore, rankRows, type RetrievalRow } from "./scoring.js";

export type RetrieveResult = {
  entries: Array<{
    id: string;
    type: MemoryType;
    title: string;
    body: string;
    tags: string[];
    score: number;
  }>;
};

export async function semanticRetrieve(
  env: Env,
  input: { projectId: string; query: string; topK: number; memoryTypes?: MemoryType[] },
): Promise<RetrieveResult> {
  const qEmb = await embedText(env, input.query);
  const vec = vectorLiteral(qEmb);
  const limit = Math.min(50, Math.max(20, input.topK * 3));
  const types = input.memoryTypes?.length ? input.memoryTypes : undefined;

  const typeFilter = types?.length
    ? `AND type::text = ANY($4::text[])`
    : "";

  const raw = await prisma.$queryRawUnsafe<
    {
      id: string;
      type: MemoryType;
      title: string;
      body: string;
      tags: string[];
      createdAt: Date;
      updatedAt: Date;
      lastAccessedAt: Date;
      accessCount: number;
      sim: number;
    }[]
  >(
    `SELECT id, type::text AS type, title, body, tags,
            "createdAt", "updatedAt", "lastAccessedAt", "accessCount",
            1 - (embedding <=> $1::vector) AS sim
     FROM "MemoryEntry"
     WHERE "projectId" = $2::uuid
       AND status = 'approved'
       AND "agingScore" > 0.2
       AND embedding IS NOT NULL
       ${typeFilter}
     ORDER BY embedding <=> $1::vector
     LIMIT $3`,
    ...(types?.length ? [vec, input.projectId, limit, types] : [vec, input.projectId, limit]),
  );

  const rows: RetrievalRow[] = raw.map((r) => ({
    id: r.id,
    type: r.type as MemoryType,
    title: r.title,
    body: r.body,
    tags: r.tags,
    createdAt: r.createdAt,
    updatedAt: r.updatedAt,
    lastAccessedAt: r.lastAccessedAt,
    accessCount: r.accessCount,
    semantic: Math.max(0, Math.min(1, Number(r.sim))),
  }));

  const ranked = rankRows(rows);
  const top = ranked.slice(0, input.topK);
  const maxAccess = rows.reduce((m, r) => Math.max(m, r.accessCount), 0);

  if (top.length > 0) {
    await prisma.memoryEntry.updateMany({
      where: { id: { in: top.map((t) => t.id) } },
      data: {
        lastAccessedAt: new Date(),
        accessCount: { increment: 1 },
      },
    });
  }

  return {
    entries: top.map((t) => ({
      id: t.id,
      type: t.type,
      title: t.title,
      body: t.body,
      tags: t.tags,
      score: compositeScore(t, maxAccess),
    })),
  };
}

const DEFAULT_CROSS_SERVICE_TOP = 16;

/**
 * Retrieves across multiple projects, dedupes by entry id (keeps best score), re-ranks globally.
 */
export async function mergeCrossServiceRetrieve(
  env: Env,
  input: { projectIds: string[]; query: string; topK?: number },
): Promise<RetrieveResult> {
  const topK = input.topK ?? DEFAULT_CROSS_SERVICE_TOP;
  const perProject = Math.min(50, Math.max(8, topK * 2));
  const merged = new Map<string, RetrieveResult["entries"][number]>();

  for (const projectId of input.projectIds) {
    const batch = await semanticRetrieve(env, {
      projectId,
      query: input.query,
      topK: perProject,
    });
    for (const e of batch.entries) {
      const prev = merged.get(e.id);
      if (!prev || e.score > prev.score) merged.set(e.id, e);
    }
  }

  const entries = [...merged.values()].sort((a, b) => b.score - a.score).slice(0, topK);
  return { entries };
}
