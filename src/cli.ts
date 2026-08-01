import { Command } from "commander";
import { runAudit } from "./index";

export function runCLI(args: string[]) {
  const program = new Command();

  program
    .name("arch-guard")
    .description("Architecture & Quality Guardrail for AI-Generated Code")
    .version("0.1.0")
    .option("-f, --format <type>", "Output format (text|json|github)", "text")
    .action((options) => {
      const result = runAudit();

      if (options.format === "json") {
        console.log(JSON.stringify(result, null, 2));
      } else if (options.format === "github") {
        // Output GitHub Workflow commands for PR annotations
        for (const v of result.violations) {
          const type = v.severity === "error" ? "error" : "warning";
          const lineStr = v.line ? `,line=${v.line}` : "";
          console.log(`::${type} file=${v.file}${lineStr}::[${v.rule.toUpperCase()}] ${v.message}`);
        }
        if (!result.passed) process.exit(1);
        process.exit(0);
      } else {
        console.log(`\n🛡️  arch-guard v0.1.0 — Architecture Audit Report\n`);
        console.log(`Scanned Files: ${result.scannedFilesCount}`);

        if (result.violations.length === 0) {
          console.log(`\x1b[32m✅ All architecture rules passed cleanly!\x1b[0m\n`);
          process.exit(0);
        }

        console.log(`\x1b[33m⚠️  Violations Found: ${result.violations.length}\x1b[0m\n`);

        for (const v of result.violations) {
          const loc = v.line ? `:${v.line}` : "";
          const color = v.severity === "error" ? "\x1b[31m" : "\x1b[33m";
          const icon = v.severity === "error" ? "❌" : "⚠️ ";
          console.log(`  ${icon} ${color}[${v.rule.toUpperCase()}]\x1b[0m \x1b[1m${v.file}${loc}\x1b[0m`);
          console.log(`     └─ ${v.message}\n`);
        }

        if (!result.passed) {
          console.log(`\x1b[31m❌ Audit Failed: Architectural errors detected.\x1b[0m\n`);
          process.exit(1);
        } else {
          console.log(`\x1b[33m⚠️ Audit Passed with warnings.\x1b[0m\n`);
          process.exit(0);
        }
      }
    });

  program.parse(args);
}

if (require.main === module) {
  runCLI(process.argv);
}
