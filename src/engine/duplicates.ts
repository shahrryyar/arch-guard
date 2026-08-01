import { globSync } from "glob";
import * as path from "path";
import type { ArchGuardConfig, Violation } from "../types";
import { extractFunctions, type FunctionDefinition } from "../ast";

export function checkDuplicateUtilities(
  files: string[],
  config: ArchGuardConfig,
  cwd: string = process.cwd()
): Violation[] {
  const violations: Violation[] = [];
  const dupConfig = config.rules.duplicateUtilities;

  if (!dupConfig || !dupConfig.enabled) {
    return violations;
  }

  // Collect reference utility functions
  const referenceFunctions: Array<{ file: string; fn: FunctionDefinition }> = [];
  for (const pattern of dupConfig.scanPaths) {
    const matched = globSync(`${pattern}/**/*.{ts,js,tsx,jsx}`, { cwd, nodir: true });
    for (const relFile of matched) {
      const absFile = path.resolve(cwd, relFile);
      const fns = extractFunctions(absFile);
      for (const fn of fns) {
        referenceFunctions.push({ file: relFile, fn });
      }
    }
  }

  // Check changed files outside the reference utility paths
  for (const relFile of files) {
    const isReferenceFile = dupConfig.scanPaths.some((p) => relFile.startsWith(p));
    if (isReferenceFile) continue;

    const absFile = path.resolve(cwd, relFile);
    const fns = extractFunctions(absFile);

    for (const targetFn of fns) {
      for (const ref of referenceFunctions) {
        if (targetFn.name === ref.fn.name && targetFn.name.length > 2) {
          violations.push({
            rule: "duplicate",
            severity: "warning",
            file: relFile,
            line: targetFn.line,
            message: dupConfig.message ||
              `AI generated a duplicate function "${targetFn.name}" in ${relFile}. Existing utility function found at ${ref.file}:${ref.fn.line}.`,
          });
        }
      }
    }
  }

  return violations;
}
