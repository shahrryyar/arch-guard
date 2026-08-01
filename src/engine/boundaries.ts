import { globSync } from "glob";
import * as path from "path";
import type { ArchGuardConfig, Violation } from "../types";
import { extractImports, resolveFileWithExtensions } from "../ast";

export function checkBoundaries(
  files: string[],
  config: ArchGuardConfig,
  cwd: string = process.cwd()
): Violation[] {
  const violations: Violation[] = [];
  const { layers, rules } = config;

  if (!rules.boundaries || rules.boundaries.length === 0) {
    return violations;
  }

  // Pre-resolve layer file maps to normalized absolute paths
  const layerFileMap = new Map<string, Set<string>>();
  for (const [layerName, pattern] of Object.entries(layers)) {
    const matchedFiles = globSync(pattern, { cwd, nodir: true }).map((f) =>
      path.normalize(path.resolve(cwd, f))
    );
    layerFileMap.set(layerName, new Set(matchedFiles));
  }

  const getLayerForFile = (absPath: string): string | undefined => {
    const normalized = path.normalize(absPath);
    for (const [layerName, set] of layerFileMap.entries()) {
      if (set.has(normalized)) return layerName;
    }
    return undefined;
  };

  for (const relativeFilePath of files) {
    const absFilePath = path.normalize(path.resolve(cwd, relativeFilePath));
    const sourceLayer = getLayerForFile(absFilePath);

    if (!sourceLayer) continue;

    const applicableRules = rules.boundaries.filter(
      (r) => r.from === sourceLayer
    );
    if (applicableRules.length === 0) continue;

    const imports = extractImports(absFilePath);

    for (const imp of imports) {
      let resolvedTarget: string | null = null;
      if (imp.specifier.startsWith(".")) {
        const rawTarget = path.resolve(path.dirname(absFilePath), imp.specifier);
        resolvedTarget = resolveFileWithExtensions(rawTarget);
      } else {
        // Alias / module resolution search
        for (const [layerName, set] of layerFileMap.entries()) {
          for (const f of set) {
            if (f.includes(imp.specifier)) {
              resolvedTarget = f;
              break;
            }
          }
        }
      }

      if (!resolvedTarget) continue;

      const targetLayer = getLayerForFile(resolvedTarget);
      if (!targetLayer) continue;

      for (const rule of applicableRules) {
        if (rule.disallowImportFrom.includes(targetLayer)) {
          const defaultMsg = `Layer "${sourceLayer}" (${relativeFilePath}) is not allowed to import from layer "${targetLayer}" (${imp.specifier})`;
          violations.push({
            rule: "boundary",
            severity: "error",
            file: relativeFilePath,
            line: imp.line,
            message: rule.message || defaultMsg,
          });
        }
      }
    }
  }

  return violations;
}
