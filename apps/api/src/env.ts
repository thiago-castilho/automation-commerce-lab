import { existsSync, readFileSync } from "node:fs";
import { resolve } from "node:path";

export function loadRootEnv() {
  const rootEnv = resolve(process.cwd(), "../../.env");
  if (!existsSync(rootEnv)) return;

  for (const line of readFileSync(rootEnv, "utf8").split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#") || !trimmed.includes("=")) continue;
    const index = trimmed.indexOf("=");
    const key = trimmed.slice(0, index).trim();
    const rawValue = trimmed.slice(index + 1).trim();
    const value = rawValue.replace(/^['"]|['"]$/g, "");
    if (key && process.env[key] === undefined) process.env[key] = value;
  }
}

loadRootEnv();
