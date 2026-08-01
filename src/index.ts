import { loadConfig } from "./config";
import { checkBoundaries } from "./engine/boundaries";
import { checkCircularDependencies } from "./engine/circular";
import { checkDuplicateUtilities } from "./engine/duplicates";
import type { ArchGuardConfig, AuditResult, Violation } from "./types";
import { globSync } from "glob";

export * from "./types";
export * from "./config";
export * from "./engine/boundaries";
export * from "./engine/circular";
export * from "./engine/duplicates";

export interface AuditOptions {
  cwd?: string;
  files?: string[];
  config?: ArchGuardConfig;
}

export function runAudit(options: AuditOptions = {}): AuditResult {
  const cwd = options.cwd || process.cwd();
  const config = options.config || loadConfig(cwd);

  const scannedFiles =
    options.files && options.files.length > 0
      ? options.files
      : globSync("src/**/*.{ts,js,tsx,jsx}", { cwd, nodir: true });

  const violations: Violation[] = [
    ...checkBoundaries(scannedFiles, config, cwd),
    ...checkCircularDependencies(scannedFiles, config, cwd),
    ...checkDuplicateUtilities(scannedFiles, config, cwd),
  ];

  const hasErrors = violations.some((v) => v.severity === "error");

  return {
    passed: !hasErrors,
    violations,
    scannedFilesCount: scannedFiles.length,
  };
}
