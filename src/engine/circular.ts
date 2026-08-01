import { globSync } from "glob";
import * as path from "path";
import type { ArchGuardConfig, Violation } from "../types";
import { extractImports, resolveFileWithExtensions } from "../ast";

export function checkCircularDependencies(
  files: string[],
  config: ArchGuardConfig,
  cwd: string = process.cwd()
): Violation[] {
  const violations: Violation[] = [];
  if (config.rules.circularDependencies?.enabled === false) {
    return violations;
  }

  // Find all source files across the project to build full import graph
  const allWorkspaceFiles = globSync("src/**/*.{ts,js,tsx,jsx}", { cwd, nodir: true }).map((f) =>
    path.normalize(path.resolve(cwd, f))
  );

  const adj = new Map<string, string[]>();

  for (const absFile of allWorkspaceFiles) {
    const imports = extractImports(absFile);
    const targets: string[] = [];

    for (const imp of imports) {
      if (imp.specifier.startsWith(".")) {
        const rawTarget = path.resolve(path.dirname(absFile), imp.specifier);
        const resolved = resolveFileWithExtensions(rawTarget);
        if (resolved) {
          targets.push(resolved);
        }
      }
    }
    adj.set(absFile, targets);
  }

  // Tarjan / DFS cycle detection
  const visited = new Set<string>();
  const inStack = new Set<string>();
  const reportedCycles = new Set<string>();

  const dfs = (node: string, stack: string[]) => {
    visited.add(node);
    inStack.add(node);
    stack.push(node);

    const neighbors = adj.get(node) || [];
    for (const neighbor of neighbors) {
      if (!visited.has(neighbor)) {
        dfs(neighbor, stack);
      } else if (inStack.has(neighbor)) {
        const cycleStartIndex = stack.indexOf(neighbor);
        const cycleNodes = stack.slice(cycleStartIndex);
        const cycleKey = cycleNodes.sort().join("->");

        if (!reportedCycles.has(cycleKey)) {
          reportedCycles.add(cycleKey);
          const cycleRelPaths = stack.slice(cycleStartIndex).map((f) => path.relative(cwd, f));
          violations.push({
            rule: "circular",
            severity: config.rules.circularDependencies?.severity || "error",
            file: path.relative(cwd, node),
            message: `Circular dependency detected: ${cycleRelPaths.join(" -> ")} -> ${path.relative(cwd, neighbor)}`,
          });
        }
      }
    }

    stack.pop();
    inStack.delete(node);
  };

  for (const node of adj.keys()) {
    if (!visited.has(node)) {
      dfs(node, []);
    }
  }

  return violations;
}
