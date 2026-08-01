import {
  __require,
  runAudit
} from "./chunk-LVD5FADT.mjs";

// src/cli.ts
import { Command } from "commander";
function runCLI(args) {
  const program = new Command();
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
if (__require.main === module) {
  runCLI(process.argv);
}
export {
  runCLI
};
