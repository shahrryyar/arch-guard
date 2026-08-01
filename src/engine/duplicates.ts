import { globSync } from "glob";
import * as path from "path";
import type { ArchGuardConfig, Violation } from "../types";
import { extractFunctions, computeSimilarity, type FunctionDefinition } from "../ast";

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

  const threshold = dupConfig.similarityThreshold ?? 0.85;

  // Collect reference utility functions from scanPaths
  const referenceFunctions: Array<{ file: string; fn: FunctionDefinition }> = [];
  for (const pattern of dupConfig.scanPaths) {
    const matched = globSync(`${pattern}/**/*.{ts,js,tsx,jsx}`, { cwd, nodir: true });
    for (const relFile of matched) {
      const absFile = path.resolve(cwd, relFile);
      const fns = extractFunctions(absFile);
      for (const fn of fns) {
        // Skip short helper functions (< 30 chars normalized)
        if (fn.normalizedTokens.length > 30) {
          referenceFunctions.push({ file: relFile, fn });
        }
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
      if (targetFn.normalizedTokens.length <= 30) continue;

      for (const ref of referenceFunctions) {
        // Same function name match OR high structural AST similarity score
        const isNameMatch = targetFn.name === ref.fn.name && targetFn.name.length > 2;
        const similarity = computeSimilarity(targetFn.normalizedTokens, ref.fn.normalizedTokens);

        if (isNameMatch || similarity >= threshold) {
          const matchType = isNameMatch ? "duplicate name" : `${(similarity * 100).toFixed(0)}% AST similarity`;
          violations.push({
            rule: "duplicate",
            severity: "warning",
            file: relFile,
            line: targetFn.line,
            message: dupConfig.message ||
              `AI generated function "${targetFn.name}" in ${relFile} matches existing utility "${ref.fn.name}" in ${ref.file}:${ref.fn.line} (${matchType}). Reuse existing utility instead of reinventing it.`,
          });
          break; // Avoid multi-flagging the same target function
        }
      }
    }
  }

  return violations;
}
