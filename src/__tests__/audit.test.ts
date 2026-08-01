import { describe, it, expect } from "vitest";
import { runAudit } from "../index";
import { ConfigSchema } from "../types";
import { computeSimilarity, normalizeASTBody } from "../ast";

describe("arch-guard Audit Engine", () => {
  it("validates config schema correctly", () => {
    const validConfig = {
      version: "1.0",
      layers: { ui: "src/ui/**/*" },
      rules: { boundaries: [] },
    };
    expect(ConfigSchema.safeParse(validConfig).success).toBe(true);
  });

  it("runs audit with default options cleanly", () => {
    const result = runAudit({
      files: [],
    });
    expect(result.passed).toBe(true);
    expect(result.violations).toHaveLength(0);
  });

  it("computes AST similarity correctly for duplicate functions", () => {
    const fn1 = "function formatDate(d) { return d.toISOString().split('T')[0]; }";
    const fn2 = "function formatDateString(dateVal) { return dateVal.toISOString().split('T')[0]; }";

    const norm1 = normalizeASTBody(fn1);
    const norm2 = normalizeASTBody(fn2);

    const similarity = computeSimilarity(norm1, norm2);
    expect(similarity).toBeGreaterThan(0.8);
  });
});
