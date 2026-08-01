import * as path from "path";
import type { ArchGuardConfig, Violation } from "../types";
import { extractImports } from "../ast";

export function checkCircularDependencies(
  files: string[],
  config: ArchGuardConfig,
  cwd: string = process.cwd()
): Violation[] {
  const violations: Violation[] = [];
  if (config.rules.circularDependencies?.enabled === false) {
    return violations;
  }

  const adj = new Map<string, string[]>();

  for (const relFile of files) {
    const absFile = path.resolve(cwd, relFile);
    const imports = extractImports(absFile);
    const targets: string[] = [];

    for (const imp of imports) {
      if (imp.specifier.startsWith(".")) {
        const absTarget = path.resolve(path.dirname(absFile), imp.specifier);
        targets.push(absTarget);
      }
    }
    adj.set(absFile, targets);
  }

  // Simple cycle detection via DFS
  const visited = new Set<string>();
  const inStack = new Set<string>();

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
        const cycle = stack.slice(cycleStartIndex).map((f) => path.relative(cwd, f));
        violations.push({
          rule: "circular",
          severity: config.rules.circularDependencies?.severity || "error",
          file: path.relative(cwd, node),
          message: `Circular dependency detected: ${cycle.join(" -> ")} -> ${path.relative(cwd, neighbor)}`,
        });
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
