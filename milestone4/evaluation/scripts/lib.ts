// Shared helpers of the evaluation scripts.
import { mkdirSync, readFileSync, writeFileSync, existsSync } from "node:fs";
import { dirname, join } from "node:path";

export const root = join(__dirname, "..");
export const casesDir = join(root, "cases");
export const resultsDir = join(root, "results");

export function readJson<T>(path: string): T {
  return JSON.parse(readFileSync(path, "utf8")) as T;
}

export function writeJson(path: string, value: unknown) {
  mkdirSync(dirname(path), { recursive: true });
  writeFileSync(path, JSON.stringify(value, null, 2) + "\n");
}

export const exists = existsSync;

/** Runs `work` over `items` with at most `limit` at a time. */
export async function pool<T>(items: T[], limit: number, work: (item: T) => Promise<void>) {
  let next = 0;
  const workers = Array.from({ length: Math.min(limit, items.length) }, async () => {
    while (next < items.length) {
      const item = items[next++];
      await work(item);
    }
  });
  await Promise.all(workers);
}

/**
 * The app's OpenAI wrapper logs one "[ai] {…}" line per call with the tokens and seconds.
 * This collects those lines while `work` runs, so the scripts record exactly what the app records.
 * Calls run in parallel, so each task gets a tag through AsyncLocalStorage.
 */
import { AsyncLocalStorage } from "node:async_hooks";
type Usage = { task: string; model: string; in: number; cached: number; out: number; s: number };
const usageStore = new AsyncLocalStorage<Usage[]>();
const originalInfo = console.info.bind(console);
console.info = (...args: unknown[]) => {
  const line = typeof args[0] === "string" ? args[0] : "";
  const bucket = usageStore.getStore();
  if (line.startsWith("[ai] ") && bucket) {
    try {
      bucket.push(JSON.parse(line.slice(5)) as Usage);
      return;
    } catch {
      // not a usage line
    }
  }
  originalInfo(...args);
};
export async function withUsage<T>(work: () => Promise<T>): Promise<{ value: T; usage: Usage[] }> {
  const usage: Usage[] = [];
  const value = await usageStore.run(usage, work);
  return { value, usage };
}

export function arg(name: string, fallback: string) {
  const index = process.argv.indexOf(`--${name}`);
  return index >= 0 ? process.argv[index + 1] ?? fallback : fallback;
}

export function photoDataUrl(file: string) {
  return `data:image/jpeg;base64,${readFileSync(join(casesDir, "photos", file)).toString("base64")}`;
}
