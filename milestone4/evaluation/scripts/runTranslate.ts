// Technical evaluation, part A: translate + help.
//
// For every case in cases/translate_cases.json and every run, two conditions:
//  - harness:  the app's own server code path of the "translate" action (app/api/companion/route.ts):
//              the same model input, system prompt (translateSystemPrompt), JSON schema, streaming
//              call and parser. Only Supabase is replaced: the photo is sent inline and the learner
//              is new, so there is no memory (as for a first translation).
//  - baseline: the same model and the same photo (same "high" detail), prompted directly in one user
//              message that contains the same information (profile essentials, time, task). No system
//              prompt, no schema, no rules. This is what a learner does with a general chatbot.
//
// Usage: npx tsx scripts/runTranslate.ts [--runs 3] [--cases T1,T2] [--conditions harness,baseline]
// Output: results/translate/<case>/<condition>_r<run>.json (existing files are skipped).

import { loadEnv } from "./env";
loadEnv();

import { join } from "node:path";
import { arg, exists, photoDataUrl, pool, readJson, resultsDir, casesDir, withUsage, writeJson } from "./lib";
import { getClient, modelFor, streamCall } from "../../../src/app/api/openai";
import { translateSystemPrompt } from "../../../src/app/api/companion/prompts";
import { learnerForModel, parseScenePart, translationJsonSchema, type Profile, type Scenario, type TranslateModelInput } from "../../../src/app/contract";

type TranslateCase = {
  id: string;
  title: string;
  photo?: string;
  text?: string;
  helpMode: Scenario;
  customInstruction?: string;
  note: string;
  localTime: string;
  baselineTask: string;
};
type CaseFile = { defaultProfile: Profile; cases: TranslateCase[] };

const maxTranslationTokens = 16384; // as in route.ts

function profileOf(file: CaseFile, item: TranslateCase): Profile {
  return { ...file.defaultProfile, note: item.note };
}

/** The harness: the translate action of route.ts for one photo or one text. */
async function harness(file: CaseFile, item: TranslateCase) {
  const profile = profileOf(file, item);
  const languages = { from: profile.learning, to: profile.native };
  const modelInput: TranslateModelInput = {
    languagePair: languages,
    helpMode: item.helpMode,
    customInstruction: item.helpMode === "Custom prompt" ? item.customInstruction : undefined,
    text: item.photo ? undefined : item.text,
    photoCount: item.photo ? 1 : undefined,
    learner: learnerForModel(profile),
    context: { localTime: item.localTime }
  };
  const system = translateSystemPrompt(item.helpMode, languages, profile);
  const images = item.photo ? [photoDataUrl(item.photo)] : [];
  const started = Date.now();
  let firstChunk = 0;
  let answer = "";
  for await (const chunk of streamCall({ task: "translate", name: "translation", schema: translationJsonSchema, system, user: modelInput, images, temperature: 0.2, maxTokens: maxTranslationTokens })) {
    if (!firstChunk) firstChunk = Date.now() - started;
    answer += chunk;
  }
  const seconds = (Date.now() - started) / 1000;
  const parsed = parseScenePart(JSON.parse(answer) as unknown);
  return { raw: answer, parsed, rendered: renderScene(parsed), firstChunkSeconds: firstChunk / 1000, seconds };
}

/** The scene as plain text, as the learner reads it on the result screen (for the judge). */
function renderScene(part: ReturnType<typeof parseScenePart>) {
  const lines = [`Title: ${part.title}`, `Situation: ${part.situation}`, "", "Translation (original — translation — value):"];
  let group = -1;
  for (const piece of part.pieces) {
    if (piece.group !== group && group !== -1) lines.push("");
    group = piece.group;
    lines.push(`- ${piece.original || "(no text)"} — ${piece.translation || ""}${piece.value ? ` — ${piece.value}` : ""}`);
  }
  lines.push("", "Tips:", part.whatToDo || "(none)");
  return lines.join("\n");
}

/** What a learner writes to a general chatbot, with the same information the app has. */
export function baselinePrompt(file: CaseFile, item: TranslateCase) {
  const profile = profileOf(file, item);
  const parts = [
    `I'm a ${profile.reason.toLowerCase()} in ${profile.country} and a ${profile.level.toLowerCase()} in ${profile.learning}. My native language is ${profile.native}.`,
    item.note ? `About me: ${item.note.charAt(0).toLowerCase()}${item.note.slice(1)}.` : "",
    `It's ${item.localTime} now.`,
    profile.feedback ? `${profile.feedback}.` : "",
    item.baselineTask
  ];
  const message = parts.filter(Boolean).join(" ");
  return item.text ? `${message}\n\n${item.text}` : message;
}

async function baseline(file: CaseFile, item: TranslateCase) {
  const client = getClient();
  const model = modelFor("translate");
  const prompt = baselinePrompt(file, item);
  const content = item.photo
    ? [{ type: "text" as const, text: prompt }, { type: "image_url" as const, image_url: { url: photoDataUrl(item.photo), detail: "high" as const } }]
    : prompt;
  const started = Date.now();
  const stream = await client.chat.completions.create({
    model,
    max_completion_tokens: maxTranslationTokens,
    messages: [{ role: "user", content }],
    stream: true,
    stream_options: { include_usage: true }
  }, { timeout: 110_000 });
  let firstChunk = 0;
  let answer = "";
  let usage: { prompt_tokens: number; completion_tokens: number; prompt_tokens_details?: { cached_tokens?: number } } | undefined;
  for await (const chunk of stream) {
    if (chunk.usage) usage = chunk.usage;
    const delta = chunk.choices[0]?.delta.content;
    if (delta) {
      if (!firstChunk) firstChunk = Date.now() - started;
      answer += delta;
    }
  }
  const seconds = (Date.now() - started) / 1000;
  console.info(`[ai] ${JSON.stringify({ task: "baseline", model, in: usage?.prompt_tokens ?? 0, cached: usage?.prompt_tokens_details?.cached_tokens ?? 0, out: usage?.completion_tokens ?? 0, s: Number(seconds.toFixed(1)) })}`);
  return { prompt, raw: answer, rendered: answer, firstChunkSeconds: firstChunk / 1000, seconds };
}

async function main() {
  const file = readJson<CaseFile>(join(casesDir, "translate_cases.json"));
  const runs = Number(arg("runs", "3"));
  const only = arg("cases", "").split(",").filter(Boolean);
  const conditions = arg("conditions", "harness,baseline").split(",");
  const jobs = file.cases
    .filter((item) => only.length === 0 || only.includes(item.id))
    .flatMap((item) => conditions.flatMap((condition) => Array.from({ length: runs }, (_, index) => ({ item, condition, run: index + 1 }))));
  await pool(jobs, 6, async ({ item, condition, run }) => {
    const out = join(resultsDir, "translate", item.id, `${condition}_r${run}.json`);
    if (exists(out)) return;
    try {
      const { value, usage } = await withUsage(() => (condition === "harness" ? harness(file, item) : baseline(file, item)));
      writeJson(out, { case: item.id, condition, run, model: modelFor("translate"), at: new Date().toISOString(), usage, ...value });
      console.log(`${item.id} ${condition} r${run}: ${value.seconds.toFixed(1)}s, out ${usage.reduce((sum, call) => sum + call.out, 0)} tokens`);
    } catch (error) {
      // A failed run is recorded as a failure, not silently retried, so it counts in the results.
      writeJson(out, { case: item.id, condition, run, model: modelFor("translate"), at: new Date().toISOString(), error: error instanceof Error ? error.message : String(error) });
      console.log(`${item.id} ${condition} r${run}: FAILED ${error instanceof Error ? error.message : error}`);
    }
  });
}

main();
