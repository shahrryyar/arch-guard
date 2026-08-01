"use strict";
var __create = Object.create;
var __defProp = Object.defineProperty;
var __getOwnPropDesc = Object.getOwnPropertyDescriptor;
var __getOwnPropNames = Object.getOwnPropertyNames;
var __getProtoOf = Object.getPrototypeOf;
var __hasOwnProp = Object.prototype.hasOwnProperty;
var __export = (target, all) => {
  for (var name in all)
    __defProp(target, name, { get: all[name], enumerable: true });
};
var __copyProps = (to, from, except, desc) => {
  if (from && typeof from === "object" || typeof from === "function") {
    for (let key of __getOwnPropNames(from))
      if (!__hasOwnProp.call(to, key) && key !== except)
        __defProp(to, key, { get: () => from[key], enumerable: !(desc = __getOwnPropDesc(from, key)) || desc.enumerable });
  }
  return to;
};
var __toESM = (mod, isNodeMode, target) => (target = mod != null ? __create(__getProtoOf(mod)) : {}, __copyProps(
  // If the importer is in node compatibility mode or this is not an ESM
  // file that has been converted to a CommonJS file using a Babel-
  // compatible transform (i.e. "__esModule" has not been set), then set
  // "default" to the CommonJS "module.exports" for node compatibility.
  isNodeMode || !mod || !mod.__esModule ? __defProp(target, "default", { value: mod, enumerable: true }) : target,
  mod
));
var __toCommonJS = (mod) => __copyProps(__defProp({}, "__esModule", { value: true }), mod);

// src/cli.ts
var cli_exports = {};
__export(cli_exports, {
  runCLI: () => runCLI
});
module.exports = __toCommonJS(cli_exports);
var import_commander = require("commander");

// src/config.ts
var fs = __toESM(require("fs"));
var path = __toESM(require("path"));

// src/types.ts
var import_zod = require("zod");
var LayerSchema = import_zod.z.record(import_zod.z.string(), import_zod.z.string());
var BoundaryRuleSchema = import_zod.z.object({
  from: import_zod.z.string(),
  disallowImportFrom: import_zod.z.array(import_zod.z.string()),
  message: import_zod.z.string().optional()
});
var DuplicateUtilityRuleSchema = import_zod.z.object({
  enabled: import_zod.z.boolean().default(true),
  scanPaths: import_zod.z.array(import_zod.z.string()).default(["src/utils", "src/lib"]),
  similarityThreshold: import_zod.z.number().min(0).max(1).default(0.85),
  message: import_zod.z.string().optional()
});
var CircularDependencyRuleSchema = import_zod.z.object({
  enabled: import_zod.z.boolean().default(true),
  severity: import_zod.z.enum(["error", "warning"]).default("error")
});
var MaxFileMetricsSchema = import_zod.z.object({
  maxLines: import_zod.z.number().optional(),
  maxExportedSymbols: import_zod.z.number().optional()
});
var ConfigSchema = import_zod.z.object({
  version: import_zod.z.string().default("1.0"),
  layers: LayerSchema.default({}),
  rules: import_zod.z.object({
    boundaries: import_zod.z.array(BoundaryRuleSchema).default([]),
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
var import_glob = require("glob");
var path2 = __toESM(require("path"));

// src/ast.ts
var fs2 = __toESM(require("fs"));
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
    const matchedFiles = (0, import_glob.globSync)(pattern, { cwd, nodir: true }).map(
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
var path3 = __toESM(require("path"));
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
var import_glob2 = require("glob");
var path4 = __toESM(require("path"));
function checkDuplicateUtilities(files, config, cwd = process.cwd()) {
  const violations = [];
  const dupConfig = config.rules.duplicateUtilities;
  if (!dupConfig || !dupConfig.enabled) {
    return violations;
  }
  const referenceFunctions = [];
  for (const pattern of dupConfig.scanPaths) {
    const matched = (0, import_glob2.globSync)(`${pattern}/**/*.{ts,js,tsx,jsx}`, { cwd, nodir: true });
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
var import_glob3 = require("glob");
function runAudit(options = {}) {
  const cwd = options.cwd || process.cwd();
  const config = options.config || loadConfig(cwd);
  const scannedFiles = options.files && options.files.length > 0 ? options.files : (0, import_glob3.globSync)("src/**/*.{ts,js,tsx,jsx}", { cwd, nodir: true });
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

// src/cli.ts
function runCLI(args) {
  const program = new import_commander.Command();
  program.name("arch-guard").description("Architecture & Quality Guardrail for AI-Generated Code").version("0.1.0").option("-f, --format <type>", "Output format (text|json)", "text").action((options) => {
    const result = runAudit();
    if (options.format === "json") {
      console.log(JSON.stringify(result, null, 2));
    } else {
      console.log(`
\u{1F6E1}\uFE0F  arch-guard v0.1.0 \u2014 Architecture Audit Report
`);
      console.log(`Scanned Files: ${result.scannedFilesCount}`);
      if (result.violations.length === 0) {
        console.log(`\u2705 All architecture rules passed cleanly!
`);
        process.exit(0);
      }
      console.log(`\u26A0\uFE0F  Violations Found: ${result.violations.length}
`);
      for (const v of result.violations) {
        const loc = v.line ? `:${v.line}` : "";
        const icon = v.severity === "error" ? "\u274C" : "\u26A0\uFE0F ";
        console.log(`  ${icon} [${v.rule.toUpperCase()}] ${v.file}${loc}`);
        console.log(`     ${v.message}
`);
      }
      if (!result.passed) {
        console.log(`\u274C Audit Failed: Architectural errors detected.
`);
        process.exit(1);
      } else {
        console.log(`\u26A0\uFE0F Audit Passed with warnings.
`);
        process.exit(0);
      }
    }
  });
  program.parse(args);
}
if (require.main === module) {
  runCLI(process.argv);
}
// Annotate the CommonJS export names for ESM import in node:
0 && (module.exports = {
  runCLI
});
