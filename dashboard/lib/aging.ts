/** Mirrors backend `agingStateFromScore` (PRD §4.5). */
export type AgingState = "fresh" | "aging" | "stale" | "aged-out";

export function agingStateFromScore(score: number): AgingState {
  if (score > 0.7) return "fresh";
  if (score > 0.4) return "aging";
  if (score >= 0.2) return "stale";
  return "aged-out";
}
