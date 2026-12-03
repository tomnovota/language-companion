// Loads OPENAI_API_KEY (and other variables) from src/.env.local, the same file the app uses.
import { readFileSync } from "node:fs";
import { join } from "node:path";

export function loadEnv() {
  const file = join(__dirname, "../../../src/.env.local");
  for (const line of readFileSync(file, "utf8").split("\n")) {
    const match = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/);
    if (match && !process.env[match[1]]) process.env[match[1]] = match[2].replace(/^["']|["']$/g, "");
  }
}
