import { parseSync } from "@swc/core";
import * as fs from "fs";

export interface ImportedSpecifier {
  specifier: string;
  line: number;
}

export interface FunctionDefinition {
  name: string;
  normalizedTokens: string;
  rawCode: string;
  line: number;
}

/**
 * Extracts all import specifiers and their line numbers using SWC AST parser.
 */
export function extractImports(filePath: string): ImportedSpecifier[] {
  if (!fs.existsSync(filePath)) return [];
  const code = fs.readFileSync(filePath, "utf-8");
  const imports: ImportedSpecifier[] = [];

  try {
    const ast = parseSync(code, {
      syntax: filePath.endsWith(".tsx") || filePath.endsWith(".jsx") ? "ecmascript" : "typescript",
      tsx: filePath.endsWith(".tsx") || filePath.endsWith(".jsx"),
      target: "es2022",
    });

    const lines = code.split("\n");

    for (const item of ast.body) {
      if (item.type === "ImportDeclaration") {
        const specifier = item.source.value;
        const line = getLineFromSpan(item.span.start, code);
        imports.push({ specifier, line });
      }
    }
  } catch {
    // Fallback regex parsing if syntax has partial edits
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

/**
 * Extracts functions and calculates AST-normalized token fingerprints for duplicate code detection.
 */
export function extractFunctions(filePath: string): FunctionDefinition[] {
  if (!fs.existsSync(filePath)) return [];
  const code = fs.readFileSync(filePath, "utf-8");
  const functions: FunctionDefinition[] = [];

  try {
    const ast = parseSync(code, {
      syntax: filePath.endsWith(".tsx") || filePath.endsWith(".jsx") ? "ecmascript" : "typescript",
      tsx: filePath.endsWith(".tsx") || filePath.endsWith(".jsx"),
      target: "es2022",
    });

    for (const item of ast.body) {
      if (item.type === "FunctionDeclaration" && item.identifier.value) {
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
    }
  } catch {
    // Fallback regex function extraction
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
            line: index + 1,
          });
        }
      }
    });
  }

  return functions;
}

/**
 * Normalizes code by stripping variable identifiers, string literals, and whitespace to form a structural AST fingerprint.
 */
export function normalizeASTBody(code: string): string {
  return code
    .replace(/\/\*[\s\S]*?\*\/|\/\/.*/g, "") // strip comments
    .replace(/(["'])(?:(?=(\\?))\2[\s\S])*?\1/g, '"STR"') // normalize string literals
    .replace(/\b\d+\b/g, "NUM") // normalize numbers
    .replace(/\b(let|const|var)\s+([a-zA-Z0-9_$]+)/g, "$1 VAR") // normalize variable names
    .replace(/\s+/g, ""); // strip whitespace
}

/**
 * Computes Dice Similarity Coefficient between two normalized token strings (0.0 = completely different, 1.0 = identical).
 */
export function computeSimilarity(str1: string, str2: string): number {
  if (str1 === str2) return 1.0;
  if (str1.length < 2 || str2.length < 2) return 0.0;

  const bigrams1 = getBigrams(str1);
  const bigrams2 = getBigrams(str2);

  let intersection = 0;
  for (const b of bigrams1) {
    if (bigrams2.has(b)) {
      intersection++;
    }
  }

  return (2.0 * intersection) / (bigrams1.size + bigrams2.size);
}

function getBigrams(str: string): Set<string> {
  const set = new Set<string>();
  for (let i = 0; i < str.length - 1; i++) {
    set.add(str.slice(i, i + 2));
  }
  return set;
}

function getLineFromSpan(startPos: number, code: string): number {
  let line = 1;
  for (let i = 0; i < Math.min(startPos, code.length); i++) {
    if (code[i] === "\n") line++;
  }
  return line;
}
