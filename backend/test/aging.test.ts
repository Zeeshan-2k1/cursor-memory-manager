import { describe, expect, it } from "vitest";
import {
  agingStateFromScore,
  computeAgingScore,
  decayLambda,
} from "../src/services/aging/decay.js";

describe("aging decay", () => {
  it("uses slower lambda for architecture", () => {
    expect(decayLambda("architecture")).toBe(0.005);
    expect(decayLambda("progress")).toBe(0.05);
  });

  it("computes bounded score", () => {
    const last = new Date(Date.now() - 10 * 24 * 60 * 60 * 1000);
    const s = computeAgingScore({
      type: "constraint",
      lastAccessedAt: last,
      accessCount: 2,
    });
    expect(s).toBeGreaterThan(0);
    expect(s).toBeLessThanOrEqual(1);
  });

  it("maps aging states", () => {
    expect(agingStateFromScore(0.8)).toBe("fresh");
    expect(agingStateFromScore(0.5)).toBe("aging");
    expect(agingStateFromScore(0.3)).toBe("stale");
    expect(agingStateFromScore(0.1)).toBe("aged-out");
  });
});
