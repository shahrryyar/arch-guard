import * as fs from "fs";

export interface ImportedSpecifier {
  specifier: string;
  line: number;
}

export interface FunctionDefinition {
  name: string;
  bodyNormalized: string;
  line: number;
}

export function extractImports(filePath: string): ImportedSpecifier[] {
  if (!fs.existsSync(filePath)) return [];
  const code = fs.readFileSync(filePath, "utf-8");
  const lines = code.split("\n");
  const imports: ImportedSpecifier[] = [];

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

export function extractFunctions(filePath: string): FunctionDefinition[] {
  if (!fs.existsSync(filePath)) return [];
  const code = fs.readFileSync(filePath, "utf-8");
  const lines = code.split("\n");
  const functions: FunctionDefinition[] = [];

  const fnRegex = /(?:function\s+([a-zA-Z0-9_$]+)|const\s+([a-zA-Z0-9_$]+)\s*=\s*(?:async\s*)?\([^)]*\)\s*=>)/g;

  lines.forEach((lineText, index) => {
    let match;
    while ((match = fnRegex.exec(lineText)) !== null) {
      const name = match[1] || match[2];
      if (name) {
        // Simple normalization for duplicate detection demo
        const bodySnippet = lineText.trim().replace(/\s+/g, " ");
        functions.push({
          name,
          bodyNormalized: bodySnippet,
          line: index + 1,
        });
      }
    }
  });

  return functions;
}
