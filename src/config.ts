import * as fs from "fs";
import * as path from "path";
import { ConfigSchema, type ArchGuardConfig } from "./types";

export function loadConfig(cwd: string = process.cwd()): ArchGuardConfig {
  const configFile = path.join(cwd, "arch-guard.config.json");

  if (!fs.existsSync(configFile)) {
    return ConfigSchema.parse({});
  }

  try {
    const raw = fs.readFileSync(configFile, "utf-8");
    const json = JSON.parse(raw);
    return ConfigSchema.parse(json);
  } catch (err) {
    throw new Error(
      `Failed to parse arch-guard.config.json: ${err instanceof Error ? err.message : String(err)}`
    );
  }
}
