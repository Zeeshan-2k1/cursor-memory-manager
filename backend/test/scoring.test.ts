import { describe, expect, it } from "vitest";
import type { MemoryType } from "../src/lib/prisma-types.js";
import { compositeScore, rankRows, type RetrievalRow } from "../src/services/retrieval/scoring.js";

function row(partial: Partial<RetrievalRow> & Pick<RetrievalRow, "id">): RetrievalRow {
  const now = new Date();
  return {
    id: partial.id,
    type: partial.type ?? "progress",
    title: partial.title ?? "t",
    body: partial.body ?? "b",
    tags: partial.tags ?? [],
    createdAt: partial.createdAt ?? now,
    updatedAt: partial.updatedAt ?? now,
    lastAccessedAt: partial.lastAccessedAt ?? now,
    accessCount: partial.accessCount ?? 0,
    semantic: partial.semantic ?? 0.5,
  };
}

describe("retrieval composite scoring", () => {
  it("weights semantic, recency, access, type", () => {
    const base = row({
      id: "1",
      semantic: 1,
      updatedAt: new Date(),
      accessCount: 10,
      type: "breaking_change" as MemoryType,
    });
    const s = compositeScore(base, 10);
    expect(s).toBeGreaterThan(0.5);
  });

  it("ranks higher semantic ahead", () => {
    const a = row({ id: "a", semantic: 0.9, updatedAt: new Date(), accessCount: 0 });
    const b = row({ id: "b", semantic: 0.2, updatedAt: new Date(), accessCount: 0 });
    const ranked = rankRows([b, a]);
    expect(ranked[0]?.id).toBe("a");
  });
});
