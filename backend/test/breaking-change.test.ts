import { describe, expect, it } from "vitest";
import { classifyBreakingChangeServerSide } from "../src/services/ingestion/breaking-change-server.js";

describe("server-side breaking change detection", () => {
  it("flags migration/sql patterns", () => {
    const r = classifyBreakingChangeServerSide({
      diff: "ALTER TABLE users ADD COLUMN x int",
      changedFiles: ["db/migrate.sql"],
    });
    expect(r.categories).toContain("database_schema_change");
    expect(r.mandatoryApproval).toBe(true);
  });

  it("detects internal change when nothing matches", () => {
    const r = classifyBreakingChangeServerSide({
      diff: "rename local helper",
      changedFiles: ["src/helper.ts"],
    });
    expect(r.categories).toContain("internal_refactor");
  });
});
