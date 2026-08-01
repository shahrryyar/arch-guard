import {
  __require,
  runAudit
} from "./chunk-ENFDTHD5.mjs";

// src/cli.ts
import { Command } from "commander";
import { execSync } from "child_process";
import * as path from "path";
import * as fs from "fs";
function runCLI(args) {
  const program = new Command();
  program.name("arch-guard").description("Architecture & Quality Guardrail for AI-Generated Code").version("0.1.0").option("-f, --format <type>", "Output format (text|json|github)", "text").option("-d, --diff <branch>", "Audit only files changed compared to git target branch (e.g. main)").option("-s, --staged", "Audit only git staged files (for pre-commit hooks)").action((options) => {
    let targetFiles = void 0;
    if (options.diff) {
      try {
        const diffOutput = execSync(`git diff --name-only ${options.diff}...HEAD`, {
          encoding: "utf-8"
        });
        targetFiles = diffOutput.split("\n").map((f) => f.trim()).filter((f) => f.length > 0 && fs.existsSync(path.resolve(process.cwd(), f)));
      } catch (err) {
        console.error(`\x1B[31m\u274C Git diff failed for target branch "${options.diff}": ${err instanceof Error ? err.message : String(err)}\x1B[0m`);
        process.exit(1);
      }
    } else if (options.staged) {
      try {
        const stagedOutput = execSync("git diff --staged --name-only", {
          encoding: "utf-8"
        });
        targetFiles = stagedOutput.split("\n").map((f) => f.trim()).filter((f) => f.length > 0 && fs.existsSync(path.resolve(process.cwd(), f)));
      } catch (err) {
        console.error(`\x1B[31m\u274C Git staged diff failed: ${err instanceof Error ? err.message : String(err)}\x1B[0m`);
        process.exit(1);
      }
    }
    const result = runAudit({ files: targetFiles });
    if (options.format === "json") {
      console.log(JSON.stringify(result, null, 2));
    } else if (options.format === "github") {
      for (const v of result.violations) {
        const type = v.severity === "error" ? "error" : "warning";
        const lineStr = v.line ? `,line=${v.line}` : "";
        console.log(`::${type} file=${v.file}${lineStr}::[${v.rule.toUpperCase()}] ${v.message}`);
      }
      if (!result.passed) process.exit(1);
      process.exit(0);
    } else {
      console.log(`
\u{1F6E1}\uFE0F  arch-guard v0.1.0 \u2014 Architecture Audit Report
`);
      if (options.diff) console.log(`Git Diff Target: ${options.diff}...HEAD`);
      if (options.staged) console.log(`Git Target: Staged files`);
      console.log(`Scanned Files: ${result.scannedFilesCount}`);
      if (result.violations.length === 0) {
        console.log(`\x1B[32m\u2705 All architecture rules passed cleanly!\x1B[0m
`);
        process.exit(0);
      }
      console.log(`\x1B[33m\u26A0\uFE0F  Violations Found: ${result.violations.length}\x1B[0m
`);
      for (const v of result.violations) {
        const loc = v.line ? `:${v.line}` : "";
        const color = v.severity === "error" ? "\x1B[31m" : "\x1B[33m";
        const icon = v.severity === "error" ? "\u274C" : "\u26A0\uFE0F ";
        console.log(`  ${icon} ${color}[${v.rule.toUpperCase()}]\x1B[0m \x1B[1m${v.file}${loc}\x1B[0m`);
        console.log(`     \u2514\u2500 ${v.message}
`);
      }
      if (!result.passed) {
        console.log(`\x1B[31m\u274C Audit Failed: Architectural errors detected.\x1B[0m
`);
        process.exit(1);
      } else {
        console.log(`\x1B[33m\u26A0\uFE0F Audit Passed with warnings.\x1B[0m
`);
        process.exit(0);
      }
    }
  });
  program.parse(args);
}
if (__require.main === module) {
  runCLI(process.argv);
}
export {
  runCLI
};
