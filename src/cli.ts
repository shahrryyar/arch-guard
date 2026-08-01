import { Command } from "commander";
import { execSync } from "child_process";
import { runAudit } from "./index";
import * as path from "path";
import * as fs from "fs";

export function runCLI(args: string[]) {
  const program = new Command();

  program
    .name("arch-guard")
    .description("Architecture & Quality Guardrail for AI-Generated Code")
    .version("0.1.0")
    .option("-f, --format <type>", "Output format (text|json|github)", "text")
    .option("-d, --diff <branch>", "Audit only files changed compared to git target branch (e.g. main)")
    .option("-s, --staged", "Audit only git staged files (for pre-commit hooks)")
    .action((options) => {
      let targetFiles: string[] | undefined = undefined;

      if (options.diff) {
        try {
          const diffOutput = execSync(`git diff --name-only ${options.diff}...HEAD`, {
            encoding: "utf-8",
          });
          targetFiles = diffOutput
            .split("\n")
            .map((f) => f.trim())
            .filter((f) => f.length > 0 && fs.existsSync(path.resolve(process.cwd(), f)));
        } catch (err) {
          console.error(`\x1b[31m❌ Git diff failed for target branch "${options.diff}": ${err instanceof Error ? err.message : String(err)}\x1b[0m`);
          process.exit(1);
        }
      } else if (options.staged) {
        try {
          const stagedOutput = execSync("git diff --staged --name-only", {
            encoding: "utf-8",
          });
          targetFiles = stagedOutput
            .split("\n")
            .map((f) => f.trim())
            .filter((f) => f.length > 0 && fs.existsSync(path.resolve(process.cwd(), f)));
        } catch (err) {
          console.error(`\x1b[31m❌ Git staged diff failed: ${err instanceof Error ? err.message : String(err)}\x1b[0m`);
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
        console.log(`\n🛡️  arch-guard v0.1.0 — Architecture Audit Report\n`);
        if (options.diff) console.log(`Git Diff Target: ${options.diff}...HEAD`);
        if (options.staged) console.log(`Git Target: Staged files`);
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
