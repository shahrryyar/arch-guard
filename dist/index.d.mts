import { z } from 'zod';

declare const LayerSchema: z.ZodRecord<z.ZodString, z.ZodString>;
declare const BoundaryRuleSchema: z.ZodObject<{
    from: z.ZodString;
    disallowImportFrom: z.ZodArray<z.ZodString, "many">;
    message: z.ZodOptional<z.ZodString>;
}, "strip", z.ZodTypeAny, {
    from: string;
    disallowImportFrom: string[];
    message?: string | undefined;
}, {
    from: string;
    disallowImportFrom: string[];
    message?: string | undefined;
}>;
declare const DuplicateUtilityRuleSchema: z.ZodObject<{
    enabled: z.ZodDefault<z.ZodBoolean>;
    scanPaths: z.ZodDefault<z.ZodArray<z.ZodString, "many">>;
    similarityThreshold: z.ZodDefault<z.ZodNumber>;
    message: z.ZodOptional<z.ZodString>;
}, "strip", z.ZodTypeAny, {
    enabled: boolean;
    scanPaths: string[];
    similarityThreshold: number;
    message?: string | undefined;
}, {
    message?: string | undefined;
    enabled?: boolean | undefined;
    scanPaths?: string[] | undefined;
    similarityThreshold?: number | undefined;
}>;
declare const CircularDependencyRuleSchema: z.ZodObject<{
    enabled: z.ZodDefault<z.ZodBoolean>;
    severity: z.ZodDefault<z.ZodEnum<["error", "warning"]>>;
}, "strip", z.ZodTypeAny, {
    enabled: boolean;
    severity: "error" | "warning";
}, {
    enabled?: boolean | undefined;
    severity?: "error" | "warning" | undefined;
}>;
declare const MaxFileMetricsSchema: z.ZodObject<{
    maxLines: z.ZodOptional<z.ZodNumber>;
    maxExportedSymbols: z.ZodOptional<z.ZodNumber>;
}, "strip", z.ZodTypeAny, {
    maxLines?: number | undefined;
    maxExportedSymbols?: number | undefined;
}, {
    maxLines?: number | undefined;
    maxExportedSymbols?: number | undefined;
}>;
declare const ConfigSchema: z.ZodObject<{
    version: z.ZodDefault<z.ZodString>;
    layers: z.ZodDefault<z.ZodRecord<z.ZodString, z.ZodString>>;
    rules: z.ZodDefault<z.ZodObject<{
        boundaries: z.ZodDefault<z.ZodArray<z.ZodObject<{
            from: z.ZodString;
            disallowImportFrom: z.ZodArray<z.ZodString, "many">;
            message: z.ZodOptional<z.ZodString>;
        }, "strip", z.ZodTypeAny, {
            from: string;
            disallowImportFrom: string[];
            message?: string | undefined;
        }, {
            from: string;
            disallowImportFrom: string[];
            message?: string | undefined;
        }>, "many">>;
        duplicateUtilities: z.ZodOptional<z.ZodObject<{
            enabled: z.ZodDefault<z.ZodBoolean>;
            scanPaths: z.ZodDefault<z.ZodArray<z.ZodString, "many">>;
            similarityThreshold: z.ZodDefault<z.ZodNumber>;
            message: z.ZodOptional<z.ZodString>;
        }, "strip", z.ZodTypeAny, {
            enabled: boolean;
            scanPaths: string[];
            similarityThreshold: number;
            message?: string | undefined;
        }, {
            message?: string | undefined;
            enabled?: boolean | undefined;
            scanPaths?: string[] | undefined;
            similarityThreshold?: number | undefined;
        }>>;
        circularDependencies: z.ZodOptional<z.ZodObject<{
            enabled: z.ZodDefault<z.ZodBoolean>;
            severity: z.ZodDefault<z.ZodEnum<["error", "warning"]>>;
        }, "strip", z.ZodTypeAny, {
            enabled: boolean;
            severity: "error" | "warning";
        }, {
            enabled?: boolean | undefined;
            severity?: "error" | "warning" | undefined;
        }>>;
        maxFileMetrics: z.ZodOptional<z.ZodObject<{
            maxLines: z.ZodOptional<z.ZodNumber>;
            maxExportedSymbols: z.ZodOptional<z.ZodNumber>;
        }, "strip", z.ZodTypeAny, {
            maxLines?: number | undefined;
            maxExportedSymbols?: number | undefined;
        }, {
            maxLines?: number | undefined;
            maxExportedSymbols?: number | undefined;
        }>>;
    }, "strip", z.ZodTypeAny, {
        boundaries: {
            from: string;
            disallowImportFrom: string[];
            message?: string | undefined;
        }[];
        duplicateUtilities?: {
            enabled: boolean;
            scanPaths: string[];
            similarityThreshold: number;
            message?: string | undefined;
        } | undefined;
        circularDependencies?: {
            enabled: boolean;
            severity: "error" | "warning";
        } | undefined;
        maxFileMetrics?: {
            maxLines?: number | undefined;
            maxExportedSymbols?: number | undefined;
        } | undefined;
    }, {
        boundaries?: {
            from: string;
            disallowImportFrom: string[];
            message?: string | undefined;
        }[] | undefined;
        duplicateUtilities?: {
            message?: string | undefined;
            enabled?: boolean | undefined;
            scanPaths?: string[] | undefined;
            similarityThreshold?: number | undefined;
        } | undefined;
        circularDependencies?: {
            enabled?: boolean | undefined;
            severity?: "error" | "warning" | undefined;
        } | undefined;
        maxFileMetrics?: {
            maxLines?: number | undefined;
            maxExportedSymbols?: number | undefined;
        } | undefined;
    }>>;
}, "strip", z.ZodTypeAny, {
    version: string;
    layers: Record<string, string>;
    rules: {
        boundaries: {
            from: string;
            disallowImportFrom: string[];
            message?: string | undefined;
        }[];
        duplicateUtilities?: {
            enabled: boolean;
            scanPaths: string[];
            similarityThreshold: number;
            message?: string | undefined;
        } | undefined;
        circularDependencies?: {
            enabled: boolean;
            severity: "error" | "warning";
        } | undefined;
        maxFileMetrics?: {
            maxLines?: number | undefined;
            maxExportedSymbols?: number | undefined;
        } | undefined;
    };
}, {
    version?: string | undefined;
    layers?: Record<string, string> | undefined;
    rules?: {
        boundaries?: {
            from: string;
            disallowImportFrom: string[];
            message?: string | undefined;
        }[] | undefined;
        duplicateUtilities?: {
            message?: string | undefined;
            enabled?: boolean | undefined;
            scanPaths?: string[] | undefined;
            similarityThreshold?: number | undefined;
        } | undefined;
        circularDependencies?: {
            enabled?: boolean | undefined;
            severity?: "error" | "warning" | undefined;
        } | undefined;
        maxFileMetrics?: {
            maxLines?: number | undefined;
            maxExportedSymbols?: number | undefined;
        } | undefined;
    } | undefined;
}>;
type ArchGuardConfig = z.infer<typeof ConfigSchema>;
interface Violation {
    rule: "boundary" | "duplicate" | "circular" | "metrics";
    severity: "error" | "warning";
    file: string;
    line?: number;
    message: string;
    snippet?: string;
}
interface AuditResult {
    passed: boolean;
    violations: Violation[];
    scannedFilesCount: number;
}

declare function loadConfig(cwd?: string): ArchGuardConfig;

declare function checkBoundaries(files: string[], config: ArchGuardConfig, cwd?: string): Violation[];

declare function checkCircularDependencies(files: string[], config: ArchGuardConfig, cwd?: string): Violation[];

declare function checkDuplicateUtilities(files: string[], config: ArchGuardConfig, cwd?: string): Violation[];

interface AuditOptions {
    cwd?: string;
    files?: string[];
    config?: ArchGuardConfig;
}
declare function runAudit(options?: AuditOptions): AuditResult;

export { type ArchGuardConfig, type AuditOptions, type AuditResult, BoundaryRuleSchema, CircularDependencyRuleSchema, ConfigSchema, DuplicateUtilityRuleSchema, LayerSchema, MaxFileMetricsSchema, type Violation, checkBoundaries, checkCircularDependencies, checkDuplicateUtilities, loadConfig, runAudit };
