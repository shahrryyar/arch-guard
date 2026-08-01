import { z } from "zod";

export const LayerSchema = z.record(z.string(), z.string());

export const BoundaryRuleSchema = z.object({
  from: z.string(),
  disallowImportFrom: z.array(z.string()),
  message: z.string().optional(),
});

export const DuplicateUtilityRuleSchema = z.object({
  enabled: z.boolean().default(true),
  scanPaths: z.array(z.string()).default(["src/utils", "src/lib"]),
  similarityThreshold: z.number().min(0).max(1).default(0.85),
  message: z.string().optional(),
});

export const CircularDependencyRuleSchema = z.object({
  enabled: z.boolean().default(true),
  severity: z.enum(["error", "warning"]).default("error"),
});

export const MaxFileMetricsSchema = z.object({
  maxLines: z.number().optional(),
  maxExportedSymbols: z.number().optional(),
});

export const ConfigSchema = z.object({
  version: z.string().default("1.0"),
  layers: LayerSchema.default({}),
  rules: z.object({
    boundaries: z.array(BoundaryRuleSchema).default([]),
    duplicateUtilities: DuplicateUtilityRuleSchema.optional(),
    circularDependencies: CircularDependencyRuleSchema.optional(),
    maxFileMetrics: MaxFileMetricsSchema.optional(),
  }).default({ boundaries: [] }),
});

export type ArchGuardConfig = z.infer<typeof ConfigSchema>;

export interface Violation {
  rule: "boundary" | "duplicate" | "circular" | "metrics";
  severity: "error" | "warning";
  file: string;
  line?: number;
  message: string;
  snippet?: string;
}

export interface AuditResult {
  passed: boolean;
  violations: Violation[];
  scannedFilesCount: number;
}
