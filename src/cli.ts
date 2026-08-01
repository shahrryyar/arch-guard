import { Command } from "commander";
import { runAudit } from "./index";

export function runCLI(args: string[]) {
  const program = new Command();

  program
    .name("arch-guard")
    .description("Architecture & Quality Guardrail for AI-Generated Code")
    .version("0.1.0")
    .option("-f, --format <type>", "Output format (text|json)", "text")
    .action((options) => {
      const result = runAudit();

      if (options.format === "json") {
        console.log(JSON.stringify(result, null, 2));
      } else {
        console.log(`\n🛡️  arch-guard v0.1.0 — Architecture Audit Report\n`);
        console.log(`Scanned Files: ${result.scannedFilesCount}`);

        if (result.violations.length === 0) {
          console.log(`✅ All architecture rules passed cleanly!\n`);
          process.exit(0);
        }

        console.log(`⚠️  Violations Found: ${result.violations.length}\n`);

        for (const v of result.violations) {
          const loc = v.line ? `:${v.line}` : "";
          const icon = v.severity === "error" ? "❌" : "⚠️ ";
          console.log(`  ${icon} [${v.rule.toUpperCase()}] ${v.file}${loc}`);
          console.log(`     ${v.message}\n`);
        }

        if (!result.passed) {
          console.log(`❌ Audit Failed: Architectural errors detected.\n`);
          process.exit(1);
        } else {
          console.log(`⚠️ Audit Passed with warnings.\n`);
          process.exit(0);
        }
      }
    });

  program.parse(args);
}

if (require.main === module) {
  runCLI(process.argv);
}
