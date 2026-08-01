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
import * as path3 from "path";

// src/ast.ts
import { parseSync } from "@swc/core";
import * as fs2 from "fs";
import * as path2 from "path";
function resolveFileWithExtensions(basePath) {
  if (fs2.existsSync(basePath) && fs2.statSync(basePath).isFile()) {
    return path2.normalize(basePath);
  }
  const extensions = [".ts", ".tsx", ".js", ".jsx", ".mjs", ".cjs"];
  for (const ext of extensions) {
    const candidate = `${basePath}${ext}`;
    if (fs2.existsSync(candidate) && fs2.statSync(candidate).isFile()) {
      return path2.normalize(candidate);
    }
  }
  for (const ext of extensions) {
    const candidate = path2.join(basePath, `index${ext}`);
    if (fs2.existsSync(candidate) && fs2.statSync(candidate).isFile()) {
      return path2.normalize(candidate);
    }
  }
  return null;
}
function extractImports(filePath) {
  if (!fs2.existsSync(filePath)) return [];
  const code = fs2.readFileSync(filePath, "utf-8");
  const imports = [];
  try {
    const ast = parseSync(code, {
      syntax: filePath.endsWith(".tsx") || filePath.endsWith(".jsx") ? "ecmascript" : "typescript",
      tsx: filePath.endsWith(".tsx") || filePath.endsWith(".jsx"),
      target: "es2022"
    });
    for (const item of ast.body) {
      if (item.type === "ImportDeclaration") {
        const specifier = item.source.value;
        const line = getLineFromSpan(item.span.start, code);
        imports.push({ specifier, line });
      } else if (item.type === "ExportNamedDeclaration" && item.source) {
        const specifier = item.source.value;
        const line = getLineFromSpan(item.span.start, code);
        imports.push({ specifier, line });
      } else if (item.type === "ExportAllDeclaration" && item.source) {
        const specifier = item.source.value;
        const line = getLineFromSpan(item.span.start, code);
        imports.push({ specifier, line });
      }
    }
  } catch {
    const lines = code.split("\n");
    const importRegex = /(?:import\s+(?:[\s\S]*?\s+from\s+)?['"]([^'"]+)['"]|require\(['"]([^'"]+)['"]\))/g;
    lines.forEach((lineText, index) => {
      let match;
      while ((match = importRegex.exec(lineText)) !== null) {
        const spec = match[1] || match[2];
        if (spec) imports.push({ specifier: spec, line: index + 1 });
      }
    });
  }
  return imports;
}
function extractFunctions(filePath) {
  if (!fs2.existsSync(filePath)) return [];
  const code = fs2.readFileSync(filePath, "utf-8");
  const functions = [];
  try {
    const ast = parseSync(code, {
      syntax: filePath.endsWith(".tsx") || filePath.endsWith(".jsx") ? "ecmascript" : "typescript",
      tsx: filePath.endsWith(".tsx") || filePath.endsWith(".jsx"),
      target: "es2022"
    });
    const visit = (item) => {
      if (item.type === "FunctionDeclaration" && item.identifier?.value) {
        const name = item.identifier.value;
        const line = getLineFromSpan(item.span.start, code);
        const rawCode = code.slice(item.span.start, item.span.end);
        const normalizedTokens = normalizeASTBody(rawCode);
        functions.push({ name, normalizedTokens, rawCode, line });
      } else if (item.type === "ExportDeclaration" && item.declaration.type === "FunctionDeclaration" && item.declaration.identifier?.value) {
        const name = item.declaration.identifier.value;
        const line = getLineFromSpan(item.span.start, code);
        const rawCode = code.slice(item.span.start, item.span.end);
        const normalizedTokens = normalizeASTBody(rawCode);
        functions.push({ name, normalizedTokens, rawCode, line });
      }
    };
    ast.body.forEach(visit);
  } catch {
    const lines = code.split("\n");
    const fnRegex = /(?:function\s+([a-zA-Z0-9_$]+)|const\s+([a-zA-Z0-9_$]+)\s*=\s*(?:async\s*)?\([^)]*\)\s*=>)/g;
    lines.forEach((lineText, index) => {
      let match;
      while ((match = fnRegex.exec(lineText)) !== null) {
        const name = match[1] || match[2];
        if (name) {
          functions.push({
            name,
            normalizedTokens: normalizeASTBody(lineText),
            rawCode: lineText,
            line: index + 1
          });
        }
      }
    });
  }
  return functions;
}
function normalizeASTBody(code) {
  return code.replace(/\/\*[\s\S]*?\*\/|\/\/.*/g, "").replace(/(["'])(?:(?=(\\?))\2[\s\S])*?\1/g, '"_STR_"').replace(/\b\d+(\.\d+)?\b/g, "_NUM_").replace(/\b(const|let|var|function|return|if|else|for|while|await|async|export|import)\b/g, "$1").replace(/\b[a-zA-Z_$][a-zA-Z0-9_$]*\b/g, "_ID_").replace(/\s+/g, "");
}
function computeSimilarity(str1, str2) {
  if (str1 === str2) return 1;
  if (str1.length < 10 || str2.length < 10) return 0;
  const bigrams1 = getBigrams(str1);
  const bigrams2 = getBigrams(str2);
  let intersection = 0;
  for (const b of bigrams1) {
    if (bigrams2.has(b)) {
      intersection++;
    }
  }
  return 2 * intersection / (bigrams1.size + bigrams2.size);
}
function getBigrams(str) {
  const set = /* @__PURE__ */ new Set();
  for (let i = 0; i < str.length - 1; i++) {
    set.add(str.slice(i, i + 2));
  }
  return set;
}
function getLineFromSpan(startPos, code) {
  let line = 1;
  for (let i = 0; i < Math.min(startPos, code.length); i++) {
    if (code[i] === "\n") line++;
  }
  return line;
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
      (f) => path3.normalize(path3.resolve(cwd, f))
    );
    layerFileMap.set(layerName, new Set(matchedFiles));
  }
  const getLayerForFile = (absPath) => {
    const normalized = path3.normalize(absPath);
    for (const [layerName, set] of layerFileMap.entries()) {
      if (set.has(normalized)) return layerName;
    }
    return void 0;
  };
  for (const relativeFilePath of files) {
    const absFilePath = path3.normalize(path3.resolve(cwd, relativeFilePath));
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
        const rawTarget = path3.resolve(path3.dirname(absFilePath), imp.specifier);
        resolvedTarget = resolveFileWithExtensions(rawTarget);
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
import { globSync as globSync2 } from "glob";
import * as path4 from "path";
function checkCircularDependencies(files, config, cwd = process.cwd()) {
  const violations = [];
  if (config.rules.circularDependencies?.enabled === false) {
    return violations;
  }
  const allWorkspaceFiles = globSync2("src/**/*.{ts,js,tsx,jsx}", { cwd, nodir: true }).map(
    (f) => path4.normalize(path4.resolve(cwd, f))
  );
  const adj = /* @__PURE__ */ new Map();
  for (const absFile of allWorkspaceFiles) {
    const imports = extractImports(absFile);
    const targets = [];
    for (const imp of imports) {
      if (imp.specifier.startsWith(".")) {
        const rawTarget = path4.resolve(path4.dirname(absFile), imp.specifier);
        const resolved = resolveFileWithExtensions(rawTarget);
        if (resolved) {
          targets.push(resolved);
        }
      }
    }
    adj.set(absFile, targets);
  }
  const visited = /* @__PURE__ */ new Set();
  const inStack = /* @__PURE__ */ new Set();
  const reportedCycles = /* @__PURE__ */ new Set();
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
        const cycleNodes = stack.slice(cycleStartIndex);
        const cycleKey = cycleNodes.sort().join("->");
        if (!reportedCycles.has(cycleKey)) {
          reportedCycles.add(cycleKey);
          const cycleRelPaths = stack.slice(cycleStartIndex).map((f) => path4.relative(cwd, f));
          violations.push({
            rule: "circular",
            severity: config.rules.circularDependencies?.severity || "error",
            file: path4.relative(cwd, node),
            message: `Circular dependency detected: ${cycleRelPaths.join(" -> ")} -> ${path4.relative(cwd, neighbor)}`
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

// src/engine/duplicates.ts
import { globSync as globSync3 } from "glob";
import * as path5 from "path";
function checkDuplicateUtilities(files, config, cwd = process.cwd()) {
  const violations = [];
  const dupConfig = config.rules.duplicateUtilities;
  if (!dupConfig || !dupConfig.enabled) {
    return violations;
  }
  const threshold = dupConfig.similarityThreshold ?? 0.85;
  const referenceFunctions = [];
  for (const pattern of dupConfig.scanPaths) {
    const matched = globSync3(`${pattern}/**/*.{ts,js,tsx,jsx}`, { cwd, nodir: true });
    for (const relFile of matched) {
      const absFile = path5.resolve(cwd, relFile);
      const fns = extractFunctions(absFile);
      for (const fn of fns) {
        if (fn.normalizedTokens.length > 30) {
          referenceFunctions.push({ file: relFile, fn });
        }
      }
    }
  }
  for (const relFile of files) {
    const isReferenceFile = dupConfig.scanPaths.some((p) => relFile.startsWith(p));
    if (isReferenceFile) continue;
    const absFile = path5.resolve(cwd, relFile);
    const fns = extractFunctions(absFile);
    for (const targetFn of fns) {
      if (targetFn.normalizedTokens.length <= 30) continue;
      for (const ref of referenceFunctions) {
        const isNameMatch = targetFn.name === ref.fn.name && targetFn.name.length > 2;
        const similarity = computeSimilarity(targetFn.normalizedTokens, ref.fn.normalizedTokens);
        if (isNameMatch || similarity >= threshold) {
          const matchType = isNameMatch ? "duplicate name" : `${(similarity * 100).toFixed(0)}% AST similarity`;
          violations.push({
            rule: "duplicate",
            severity: "warning",
            file: relFile,
            line: targetFn.line,
            message: dupConfig.message || `AI generated function "${targetFn.name}" in ${relFile} matches existing utility "${ref.fn.name}" in ${ref.file}:${ref.fn.line} (${matchType}). Reuse existing utility instead of reinventing it.`
          });
          break;
        }
      }
    }
  }
  return violations;
}

// src/index.ts
import { globSync as globSync4 } from "glob";
function runAudit(options = {}) {
  const cwd = options.cwd || process.cwd();
  const config = options.config || loadConfig(cwd);
  const scannedFiles = options.files && options.files.length > 0 ? options.files : globSync4("src/**/*.{ts,js,tsx,jsx}", { cwd, nodir: true });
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
