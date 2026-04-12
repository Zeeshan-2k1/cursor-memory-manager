import type { MemoryType } from "../../lib/prisma-types.js";

/**
 * PRD §4.5 — λ per category (constraints/architecture slow; progress/gotcha medium; progress fast).
 * Mapped to MemoryType for implementation.
 */
export function decayLambda(type: MemoryType): number {
  switch (type) {
    case "architecture":
    case "constraint":
      return 0.005;
    case "progress":
      return 0.05;
    default:
      return 0.02;
  }
}

export function accessBoost(accessCount: number): number {
  return Math.min(1.0 + accessCount * 0.05, 2.0);
}

/**
 * PRD §4.5 — recompute aging score from last access + access count.
 * agingScore ≈ e^(-λ × daysSinceLastAccess) × accessBoost, clamped to [0,1].
 */
export function computeAgingScore(input: {
  type: MemoryType;
  lastAccessedAt: Date;
  accessCount: number;
  now?: Date;
}): number {
  const now = input.now ?? new Date();
  const days = Math.max(0, (now.getTime() - input.lastAccessedAt.getTime()) / (1000 * 60 * 60 * 24));
  const λ = decayLambda(input.type);
  const decayFactor = Math.exp(-λ * days);
  const boost = accessBoost(input.accessCount);
  const raw = decayFactor * boost;
  return Math.min(1, Math.max(0, raw));
}

export type AgingState = "fresh" | "aging" | "stale" | "aged-out";

export function agingStateFromScore(score: number): AgingState {
  if (score > 0.7) return "fresh";
  if (score > 0.4) return "aging";
  if (score >= 0.2) return "stale";
  return "aged-out";
}
