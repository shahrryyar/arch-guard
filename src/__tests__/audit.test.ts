import { describe, it, expect } from "vitest";
import { runAudit } from "../index";
import { ConfigSchema } from "../types";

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
});
