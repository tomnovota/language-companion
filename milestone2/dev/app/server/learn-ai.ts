import OpenAI from "openai";
import { readFile, realpath, stat } from "node:fs/promises";
import path from "node:path";

export class LearnConfigurationError extends Error {}

export function parseKeyFile(source: string): unknown {
  let data = source.trim();
  if (data.startsWith("module.exports")) {
    const match = /^module\.exports\s*=\s*(\{[\s\S]*\})\s*;?\s*$/.exec(data);
    if (!match) throw new Error("Unsupported key file format");
    // Parse a literal object only. Never require/import/eval the secret file.
    data = match[1]
      .replace(/([{,]\s*)([A-Za-z_$][\w$]*)\s*:/g, '$1"$2":')
      .replace(/'([^'\\\r\n]*)'/g, (_, value: string) => JSON.stringify(value))
      .replace(/,\s*}/g, "}");
  }
  return JSON.parse(data);
}

export async function getLearnAI() {
  const provider = process.env.LEARN_AI_PROVIDER || "openai";
  const mode = process.env.AI_KEY_MODE || "env";
  if (!["openai", "openrouter"].includes(provider)) throw new LearnConfigurationError("LEARN_AI_PROVIDER must be openai or openrouter.");
  if (!["env", "local_computer"].includes(mode)) throw new LearnConfigurationError("AI_KEY_MODE must be env or local_computer.");
  const keyName = provider === "openrouter" ? "OPENROUTER_API_KEY" : "OPENAI_API_KEY";
  let key: unknown;
  if (mode === "local_computer") {
    const file = process.env.AI_KEYS_FILE;
    if (!file || !path.isAbsolute(file)) throw new LearnConfigurationError("Set AI_KEYS_FILE to an absolute path outside the repository.");
    let keys: unknown;
    try {
      const resolved = await realpath(file);
      const repo = await realpath(path.resolve(process.cwd(), "../.."));
      const relative = path.relative(repo, resolved);
      if (relative === "" || (!relative.startsWith(`..${path.sep}`) && relative !== ".." && !path.isAbsolute(relative))) {
        throw new LearnConfigurationError("Keep the key file outside the repository.");
      }
      const info = await stat(resolved);
      if (!info.isFile() || info.size > 16384) throw new LearnConfigurationError("Use a small JSON or literal CommonJS key file.");
      if (process.platform !== "win32" && (info.mode & 0o077) !== 0) throw new LearnConfigurationError("Restrict the key file permissions with chmod 600.");
      keys = parseKeyFile(await readFile(resolved, "utf8"));
    } catch (error) {
      if (error instanceof LearnConfigurationError) throw error;
      throw new LearnConfigurationError("Cannot read the local key file. Check AI_KEYS_FILE, file access, and JSON / literal CommonJS format.");
    }
    if (keys && typeof keys === "object" && !Array.isArray(keys)) key = (keys as Record<string, unknown>)[keyName];
  } else key = process.env[keyName];
  if (typeof key !== "string" || !key.trim() || key.includes("your_api_key")) throw new LearnConfigurationError(`Configure ${keyName} in the selected key source.`);
  return {
    client: new OpenAI({ apiKey: key.trim(), baseURL: provider === "openrouter" ? "https://openrouter.ai/api/v1" : "https://api.openai.com/v1", timeout: 45000, maxRetries: 0 }),
    model: process.env.LEARN_AI_MODEL || (provider === "openrouter" ? "openai/gpt-4.1-mini" : "gpt-4.1-mini")
  };
}
