var __require = /* @__PURE__ */ ((x) => typeof require !== "undefined" ? require : typeof Proxy !== "undefined" ? new Proxy(x, {
  get: (a, b) => (typeof require !== "undefined" ? require : a)[b]
}) : x)(function(x) {
  if (typeof require !== "undefined") return require.apply(this, arguments);
  throw Error('Dynamic require of "' + x + '" is not supported');
});

// src/config.ts
import * as fs from "fs";
import * as path from "path";

// src/types.ts
import { z } from "zod";
var LayerSchema = z.record(z.string(), z.string());
var BoundaryRuleSchema = z.object({
  from: z.string(),
  disallowImportFrom: z.array(z.string()),
  message: z.string().optional()
});
var DuplicateUtilityRuleSchema = z.object({
  enabled: z.boolean().default(true),
  scanPaths: z.array(z.string()).default(["src/utils", "src/lib"]),
  similarityThreshold: z.number().min(0).max(1).default(0.85),
  message: z.string().optional()
});
var CircularDependencyRuleSchema = z.object({
  enabled: z.boolean().default(true),
  severity: z.enum(["error", "warning"]).default("error")
});
var MaxFileMetricsSchema = z.object({
  maxLines: z.number().optional(),
  maxExportedSymbols: z.number().optional()
});
var ConfigSchema = z.object({
  version: z.string().default("1.0"),
  layers: LayerSchema.default({}),
  rules: z.object({
    boundaries: z.array(BoundaryRuleSchema).default([]),
    duplicateUtilities: DuplicateUtilityRuleSchema.optional(),
    circularDependencies: CircularDependencyRuleSchema.optional(),
    maxFileMetrics: MaxFileMetricsSchema.optional()
  }).default({ boundaries: [] })
});

// src/config.ts
function loadConfig(cwd = process.cwd()) {
  const configFile = path.join(cwd, "arch-guard.config.json");
  if (!fs.existsSync(configFile)) {
    return ConfigSchema.parse({});
  }
  try {
    const raw = fs.readFileSync(configFile, "utf-8");
    const json = JSON.parse(raw);
    return ConfigSchema.parse(json);
  } catch (err) {
    throw new Error(
      `Failed to parse arch-guard.config.json: ${err instanceof Error ? err.message : String(err)}`
    );
  }
}

// src/engine/boundaries.ts
import { globSync } from "glob";
import * as path2 from "path";

// src/ast.ts
import * as fs2 from "fs";
function extractImports(filePath) {
  if (!fs2.existsSync(filePath)) return [];
  const code = fs2.readFileSync(filePath, "utf-8");
  const lines = code.split("\n");
  const imports = [];
  const importRegex = /(?:import\s+(?:[\s\S]*?\s+from\s+)?['"]([^'"]+)['"]|require\(['"]([^'"]+)['"]\))/g;
  lines.forEach((lineText, index) => {
    let match;
    while ((match = importRegex.exec(lineText)) !== null) {
      const spec = match[1] || match[2];
      if (spec) {
        imports.push({ specifier: spec, line: index + 1 });
      }
    }
  });
  return imports;
}
function extractFunctions(filePath) {
  if (!fs2.existsSync(filePath)) return [];
  const code = fs2.readFileSync(filePath, "utf-8");
  const lines = code.split("\n");
  const functions = [];
  const fnRegex = /(?:function\s+([a-zA-Z0-9_$]+)|const\s+([a-zA-Z0-9_$]+)\s*=\s*(?:async\s*)?\([^)]*\)\s*=>)/g;
  lines.forEach((lineText, index) => {
    let match;
    while ((match = fnRegex.exec(lineText)) !== null) {
      const name = match[1] || match[2];
      if (name) {
        const bodySnippet = lineText.trim().replace(/\s+/g, " ");
        functions.push({
          name,
          bodyNormalized: bodySnippet,
          line: index + 1
        });
      }
    }
  });
  return functions;
}

// src/engine/boundaries.ts
function checkBoundaries(files, config, cwd = process.cwd()) {
  const violations = [];
  const { layers, rules } = config;
  if (!rules.boundaries || rules.boundaries.length === 0) {
    return violations;
  }
  const layerFileMap = /* @__PURE__ */ new Map();
  for (const [layerName, pattern] of Object.entries(layers)) {
    const matchedFiles = globSync(pattern, { cwd, nodir: true }).map(
      (f) => path2.resolve(cwd, f)
    );
    layerFileMap.set(layerName, new Set(matchedFiles));
  }
  const getLayerForFile = (absPath) => {
    for (const [layerName, set] of layerFileMap.entries()) {
      if (set.has(absPath)) return layerName;
    }
    return void 0;
  };
  for (const relativeFilePath of files) {
    const absFilePath = path2.resolve(cwd, relativeFilePath);
    const sourceLayer = getLayerForFile(absFilePath);
    if (!sourceLayer) continue;
    const applicableRules = rules.boundaries.filter(
      (r) => r.from === sourceLayer
    );
    if (applicableRules.length === 0) continue;
    const imports = extractImports(absFilePath);
    for (const imp of imports) {
      let resolvedTarget = null;
      if (imp.specifier.startsWith(".")) {
        resolvedTarget = path2.resolve(path2.dirname(absFilePath), imp.specifier);
      } else {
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
            message: rule.message || defaultMsg
          });
        }
      }
    }
  }
  return violations;
}

// src/engine/circular.ts
import * as path3 from "path";
function checkCircularDependencies(files, config, cwd = process.cwd()) {
  const violations = [];
  if (config.rules.circularDependencies?.enabled === false) {
    return violations;
  }
  const adj = /* @__PURE__ */ new Map();
  for (const relFile of files) {
    const absFile = path3.resolve(cwd, relFile);
    const imports = extractImports(absFile);
    const targets = [];
    for (const imp of imports) {
      if (imp.specifier.startsWith(".")) {
        const absTarget = path3.resolve(path3.dirname(absFile), imp.specifier);
        targets.push(absTarget);
      }
    }
    adj.set(absFile, targets);
  }
  const visited = /* @__PURE__ */ new Set();
  const inStack = /* @__PURE__ */ new Set();
  const dfs = (node, stack) => {
    visited.add(node);
    inStack.add(node);
    stack.push(node);
    const neighbors = adj.get(node) || [];
    for (const neighbor of neighbors) {
      if (!visited.has(neighbor)) {
        dfs(neighbor, stack);
      } else if (inStack.has(neighbor)) {
        const cycleStartIndex = stack.indexOf(neighbor);
        const cycle = stack.slice(cycleStartIndex).map((f) => path3.relative(cwd, f));
        violations.push({
          rule: "circular",
          severity: config.rules.circularDependencies?.severity || "error",
          file: path3.relative(cwd, node),
          message: `Circular dependency detected: ${cycle.join(" -> ")} -> ${path3.relative(cwd, neighbor)}`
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

// src/engine/duplicates.ts
import { globSync as globSync2 } from "glob";
import * as path4 from "path";
function checkDuplicateUtilities(files, config, cwd = process.cwd()) {
  const violations = [];
  const dupConfig = config.rules.duplicateUtilities;
  if (!dupConfig || !dupConfig.enabled) {
    return violations;
  }
  const referenceFunctions = [];
  for (const pattern of dupConfig.scanPaths) {
    const matched = globSync2(`${pattern}/**/*.{ts,js,tsx,jsx}`, { cwd, nodir: true });
    for (const relFile of matched) {
      const absFile = path4.resolve(cwd, relFile);
      const fns = extractFunctions(absFile);
      for (const fn of fns) {
        referenceFunctions.push({ file: relFile, fn });
      }
    }
  }
  for (const relFile of files) {
    const isReferenceFile = dupConfig.scanPaths.some((p) => relFile.startsWith(p));
    if (isReferenceFile) continue;
    const absFile = path4.resolve(cwd, relFile);
    const fns = extractFunctions(absFile);
    for (const targetFn of fns) {
      for (const ref of referenceFunctions) {
        if (targetFn.name === ref.fn.name && targetFn.name.length > 2) {
          violations.push({
            rule: "duplicate",
            severity: "warning",
            file: relFile,
            line: targetFn.line,
            message: dupConfig.message || `AI generated a duplicate function "${targetFn.name}" in ${relFile}. Existing utility function found at ${ref.file}:${ref.fn.line}.`
          });
        }
      }
    }
  }
  return violations;
}

// src/index.ts
import { globSync as globSync3 } from "glob";
function runAudit(options = {}) {
  const cwd = options.cwd || process.cwd();
  const config = options.config || loadConfig(cwd);
  const scannedFiles = options.files && options.files.length > 0 ? options.files : globSync3("src/**/*.{ts,js,tsx,jsx}", { cwd, nodir: true });
  const violations = [
    ...checkBoundaries(scannedFiles, config, cwd),
    ...checkCircularDependencies(scannedFiles, config, cwd),
    ...checkDuplicateUtilities(scannedFiles, config, cwd)
  ];
  const hasErrors = violations.some((v) => v.severity === "error");
  return {
    passed: !hasErrors,
    violations,
    scannedFilesCount: scannedFiles.length
  };
}

export {
  __require,
  LayerSchema,
  BoundaryRuleSchema,
  DuplicateUtilityRuleSchema,
  CircularDependencyRuleSchema,
  MaxFileMetricsSchema,
  ConfigSchema,
  loadConfig,
  checkBoundaries,
  checkCircularDependencies,
  checkDuplicateUtilities,
  runAudit
};
