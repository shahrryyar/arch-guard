import {
  __require,
  runAudit
} from "./chunk-AX7JDKJU.mjs";

// src/cli.ts
import { Command } from "commander";
function runCLI(args) {
  const program = new Command();
  program.name("arch-guard").description("Architecture & Quality Guardrail for AI-Generated Code").version("0.1.0").option("-f, --format <type>", "Output format (text|json|github)", "text").action((options) => {
    const result = runAudit();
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
