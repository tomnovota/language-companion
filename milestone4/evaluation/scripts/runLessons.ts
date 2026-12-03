// Technical evaluation, part B: lesson planning with and without context.
//
// The "lessons" action of app/api/companion/route.ts, for each learner in cases/lesson_cases.json,
// under three conditions that differ only in what the model is told about the learner:
//  - full:        profile + encounters (with questions) + learned phrases + dismissed/waiting lessons
//                 + memory (the notebook, and for a request the memories recalled by embedding
//                 similarity, exactly as context.ts does with the app's in-memory test store);
//  - noMemory:    the same without the notebook and memories;
//  - profileOnly: only the profile (and the wish of a request). This is what a lesson generator
//                 without the app's context knows.
// Everything else (system prompt, schema, parser, the Simplified-character retry, the filters)
// is the same as in the app.
//
// Usage: npx tsx scripts/runLessons.ts [--runs 3] [--cases L1,L2] [--conditions full,noMemory,profileOnly]
// Output: results/lessons/<case>/<condition>_r<run>.json (existing files are skipped).

import { loadEnv } from "./env";
loadEnv();

import { readFileSync } from "node:fs";
import { join } from "node:path";
import { arg, casesDir, exists, pool, readJson, resultsDir, withUsage, writeJson } from "./lib";
import { modelFor, structuredCall } from "../../../src/app/api/openai";
import { lessonsSystemPrompt, withMemory } from "../../../src/app/api/companion/prompts";
import { memoryFor } from "../../../src/app/api/agent/context";
import { testStore } from "../../../src/app/api/agent/memory";
import { embed } from "../../../src/app/api/agent/recall";
import {
  learnerForModel, learningLanguageOf, lessonsJsonSchema, parseLessonsResult,
  type DismissReason, type HistoryEntry, type LearnedCard, type LessonsModelInput, type MemoryKind, type Profile
} from "../../../src/app/contract";

type LessonCase = {
  id: string;
  title: string;
  profile: Partial<Profile>;
  trigger: "open" | "request";
  wish?: string;
  localTime: string;
  encounters: (Omit<HistoryEntry, "savedAt"> & { daysAgo: number })[];
  learned: LearnedCard[];
  dismissed: { title: string; reason?: DismissReason; daysAgo: number }[];
  waiting: { title: string; source: "new" | "review" | "stay"; phrases: string[] }[];
  notebook: string;
  memories: { kind: MemoryKind; text: string }[];
};
type CaseFile = { defaultProfile: Profile; cases: LessonCase[] };
type Condition = "full" | "noMemory" | "profileOnly";

// The Simplified-only characters of route.ts, read from its source so the check is the app's own.
const routeSource = readFileSync(join(__dirname, "../../../src/app/api/companion/route.ts"), "utf8");
const simplifiedOnly = new Set(Array.from(routeSource.match(/const simplifiedOnly = new Set\(Array\.from\(\s*"([^"]+)"/)?.[1] ?? ""));
if (simplifiedOnly.size < 100) throw new Error("Could not read the Simplified character list from route.ts.");
function driftsToSimplified(profile: Profile, value: unknown) {
  if (!/traditional|繁/i.test(learningLanguageOf(profile))) return false;
  return Array.from(JSON.stringify(value)).some((char) => simplifiedOnly.has(char));
}

// A fixed "now" per case (its local time), so savedAt and dismissedAt do not depend on the day of the run.
function nowOf(item: LessonCase) {
  const match = item.localTime.match(/(\d{1,2}) (\w+) (\d{4}), (\d{2}):(\d{2})/);
  if (!match) throw new Error(`Bad localTime in ${item.id}`);
  return new Date(`${match[2]} ${match[1]}, ${match[3]} ${match[4]}:${match[5]}:00 GMT+0800`).getTime();
}
const day = 24 * 3600 * 1000;

// The memories' embeddings are computed once per case and reused by every run and condition.
const embedded = new Map<string, { kind: MemoryKind; text: string; embedding: number[] }[]>();
async function memoriesOf(item: LessonCase) {
  if (!embedded.has(item.id)) {
    const vectors = await embed(item.memories.map((memory) => memory.text));
    embedded.set(item.id, item.memories.map((memory, index) => ({ ...memory, embedding: vectors[index] })));
  }
  return embedded.get(item.id)!;
}

async function lessons(file: CaseFile, item: LessonCase, condition: Condition) {
  const profile: Profile = { ...file.defaultProfile, ...item.profile };
  const now = nowOf(item);
  const withContext = condition !== "profileOnly";
  const history: HistoryEntry[] = withContext
    ? item.encounters.map(({ daysAgo, ...entry }) => ({ ...entry, savedAt: new Date(now - daysAgo * day).toISOString() }))
    : [];
  // As route.ts: the memory query is the wish for a request; on opening the app, only the notebook.
  const query = item.trigger === "request" ? item.wish ?? "" : undefined;
  const memory = condition === "full"
    ? await memoryFor(testStore({ notebook: item.notebook, memories: await memoriesOf(item) }), query)
    : undefined;
  const modelInput: LessonsModelInput = {
    learner: learnerForModel(profile),
    trigger: item.trigger,
    minLessons: 1,
    maxLessons: 1,
    wish: item.trigger === "request" ? item.wish : undefined,
    waitingLessons: withContext ? item.waiting : [],
    dismissedLessons: withContext ? item.dismissed.map((lesson) => ({ title: lesson.title, reason: lesson.reason, dismissedAt: new Date(now - lesson.daysAgo * day).toISOString() })) : [],
    alreadyLearned: withContext ? item.learned : [],
    encounters: history,
    context: { localTime: item.localTime },
    memory
  };
  const system = withMemory(lessonsSystemPrompt(profile), modelInput);
  const started = Date.now();
  const write = async () => parseLessonsResult(await structuredCall({ task: "lessons", name: "lessons", schema: lessonsJsonSchema, system, user: modelInput, temperature: 0.7, maxTokens: 3000 }));
  let result = await write();
  let retried = false;
  if (driftsToSimplified(profile, result.lessons)) {
    retried = true;
    result = await write();
  }
  const knownIds = new Set(history.map((entry) => entry.id).filter(Boolean));
  const kept = result.lessons
    .filter((lesson) => lesson.title.trim() && lesson.phrases.length > 0)
    .slice(0, modelInput.maxLessons)
    .map((lesson) => ({ ...lesson, encounterId: knownIds.has(lesson.encounterId) ? lesson.encounterId : "" }));
  return {
    seconds: (Date.now() - started) / 1000,
    retriedForSimplified: retried,
    simplifiedAfterRetry: driftsToSimplified(profile, kept),
    memorySent: memory ?? null,
    lessons: kept
  };
}

async function main() {
  const file = readJson<CaseFile>(join(casesDir, "lesson_cases.json"));
  const runs = Number(arg("runs", "3"));
  const only = arg("cases", "").split(",").filter(Boolean);
  const conditions = arg("conditions", "full,noMemory,profileOnly").split(",") as Condition[];
  const selected = file.cases.filter((item) => only.length === 0 || only.includes(item.id));
  // Embeddings first, so parallel runs do not compute them twice.
  for (const item of selected) await memoriesOf(item);
  const jobs = selected.flatMap((item) => conditions.flatMap((condition) => Array.from({ length: runs }, (_, index) => ({ item, condition, run: index + 1 }))));
  await pool(jobs, 6, async ({ item, condition, run }) => {
    const out = join(resultsDir, "lessons", item.id, `${condition}_r${run}.json`);
    if (exists(out)) return;
    try {
      const { value, usage } = await withUsage(() => lessons(file, item, condition));
      writeJson(out, { case: item.id, condition, run, model: modelFor("lessons"), at: new Date().toISOString(), usage, ...value });
      console.log(`${item.id} ${condition} r${run}: ${value.lessons.map((lesson) => `${lesson.title} [${lesson.phrases.map((phrase) => phrase.target).join(", ")}]`).join(" | ")}`);
    } catch (error) {
      writeJson(out, { case: item.id, condition, run, model: modelFor("lessons"), at: new Date().toISOString(), error: error instanceof Error ? error.message : String(error) });
      console.log(`${item.id} ${condition} r${run}: FAILED ${error instanceof Error ? error.message : error}`);
    }
  });
}

main();
