import type { MemoryType } from "../../lib/prisma-types.js";

/** PRD §4.4 — relative ordering for type_weight component */
const TYPE_WEIGHT: Record<MemoryType, number> = {
  breaking_change: 1,
  constraint: 0.95,
  decision: 0.9,
  pattern: 0.85,
  gotcha: 0.8,
  architecture: 0.75,
  progress: 0.7,
};

export type RetrievalRow = {
  id: string;
  type: MemoryType;
  title: string;
  body: string;
  tags: string[];
  createdAt: Date;
  updatedAt: Date;
  lastAccessedAt: Date;
  accessCount: number;
  semantic: number;
};

function clamp01(n: number): number {
  return Math.min(1, Math.max(0, n));
}

/** Normalize recency: newer => higher, based on updatedAt */
export function recencyScore(updatedAt: Date, now: Date = new Date()): number {
  const ms = now.getTime() - updatedAt.getTime();
  const days = ms / (1000 * 60 * 60 * 24);
  // 0 days -> 1, 365+ days -> approaches 0
  return clamp01(Math.exp(-days / 180));
}

/** Normalize access frequency */
export function accessScore(accessCount: number, maxInBatch: number): number {
  if (maxInBatch <= 0) return 0;
  return clamp01(Math.log1p(accessCount) / Math.log1p(maxInBatch));
}

export function typeWeightScore(type: MemoryType): number {
  return TYPE_WEIGHT[type] ?? 0.7;
}

/**
 * Composite score: 0.6 semantic + 0.2 recency + 0.1 access + 0.1 type (PRD §4.4)
 */
export function compositeScore(row: RetrievalRow, maxAccess: number, now?: Date): number {
  const rec = recencyScore(row.updatedAt, now);
  const acc = accessScore(row.accessCount, maxAccess);
  const tw = typeWeightScore(row.type);
  return 0.6 * row.semantic + 0.2 * rec + 0.1 * acc + 0.1 * tw;
}

export function rankRows(rows: RetrievalRow[], now?: Date): RetrievalRow[] {
  const maxAccess = rows.reduce((m, r) => Math.max(m, r.accessCount), 0);
  return [...rows]
    .map((r) => ({ r, s: compositeScore(r, maxAccess, now) }))
    .sort((a, b) => b.s - a.s)
    .map((x) => x.r);
}
