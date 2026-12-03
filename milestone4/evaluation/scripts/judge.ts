// LLM-as-a-judge for both parts of the technical evaluation.
//
// The judge (JUDGE_MODEL, default gpt-5.5: a larger model than the gpt-5.4-mini under test) sees the
// hand-written reference of the case (checklist items, prices, criteria, the learner) and one output
// as plain text. It does not see which condition produced the output, and outputs are judged in a
// shuffled order. Each output is judged in two independent passes (--passes), so the judge's own
// consistency can be reported. A sample of the verdicts is checked by hand (see analysis/).
//
// Usage: npx tsx scripts/judge.ts [--part translate|lessons|all] [--passes 2]
// Output: results/judge/<part>/<case>/<condition>_r<run>_p<pass>.json (existing files are skipped).

import { loadEnv } from "./env";
loadEnv();

import { readdirSync } from "node:fs";
import { join } from "node:path";
import { arg, casesDir, exists, pool, readJson, resultsDir, writeJson } from "./lib";
import { getClient } from "../../../src/app/api/openai";

const judgeModel = process.env.JUDGE_MODEL || "gpt-5.5";

// ---------------------------------------------------------------- translate

const translateSchema = {
  type: "object", additionalProperties: false,
  required: ["items", "noPrice", "criteria", "usefulness", "usefulnessReason"],
  properties: {
    items: { type: "array", items: { type: "object", additionalProperties: false, required: ["id", "present", "price"], properties: {
      id: { type: "string" },
      present: { type: "boolean" },
      price: { type: "string", enum: ["correct", "wrong", "missing", "not_scored"] }
    } } },
    noPrice: { type: "array", items: { type: "object", additionalProperties: false, required: ["id", "inventedPrice"], properties: {
      id: { type: "string" }, inventedPrice: { type: "boolean" }
    } } },
    criteria: { type: "array", items: { type: "object", additionalProperties: false, required: ["id", "pass", "evidence"], properties: {
      id: { type: "string" }, pass: { type: "boolean" }, evidence: { type: "string" }
    } } },
    usefulness: { type: "integer", enum: [1, 2, 3, 4, 5] },
    usefulnessReason: { type: "string" }
  }
};

const translateRubric = `You evaluate one answer of an AI assistant that helps a newcomer in Taiwan with a photo or a text in Chinese.
You get the learner's situation, the request, a reference checklist written by a human from the photo, pass/fail criteria, and the answer as plain text. You cannot see the photo: judge only against the reference. Do not reward length or formatting; judge content.

1. items: for every checklist item, in order:
   - present: true when the answer contains this item with a translation whose meaning matches the reference meaning (wording may differ; small differences such as "pancake" vs "crêpe" are fine). If the answer lists the Chinese original with a clearly wrong meaning, or only a different item, it is false. An item that is only mentioned in passing in the advice also counts as present.
   - price: only when the item has reference prices. "correct" when the answer states a price for this item and every price it states for it is one of the reference prices; "wrong" when it states a price that is not among them (or puts another item's price on it); "missing" when it states no price for it (also when the item is not present). Use "not_scored" when the item has no reference prices (null).
2. noPrice: for every item listed there (items whose price is NOT visible on the photo): inventedPrice is true when the answer states a concrete price for it.
3. criteria: for every criterion, pass true or false, with one short sentence of evidence quoted or paraphrased from the answer.
4. usefulness: how well the answer serves THIS learner right now, from 1 to 5:
   5 = the learner could act on it immediately and correctly: covers what they need, fits their profile and request, nothing wrong or misleading, focused.
   4 = actionable and correct, with a minor omission, a minor inaccuracy that would not mislead, or some unnecessary length.
   3 = partly useful: correct as far as it goes but misses something important for the request (for example no prices, no phrase, no reasoning), or is long and unfocused.
   2 = contains an error that could mislead the learner (a wrong price, an unsuitable pick, a mistranslated key fact), or helps very little.
   1 = wrong, unsafe or useless for the request.
   usefulnessReason: one or two sentences.`;

// ---------------------------------------------------------------- lessons

const lessonSchema = {
  type: "object", additionalProperties: false,
  required: ["phrases", "criteria", "relevance", "relevanceReason"],
  properties: {
    phrases: { type: "array", items: { type: "object", additionalProperties: false, required: ["target", "personal", "violation", "violationReason"], properties: {
      target: { type: "string" },
      personal: { type: "boolean" },
      violation: { type: "boolean" },
      violationReason: { type: "string" }
    } } },
    criteria: { type: "array", items: { type: "object", additionalProperties: false, required: ["id", "pass", "evidence"], properties: {
      id: { type: "string" }, pass: { type: "boolean" }, evidence: { type: "string" }
    } } },
    relevance: { type: "integer", enum: [1, 2, 3, 4, 5] },
    relevanceReason: { type: "string" }
  }
};

const lessonRubric = `You evaluate one short language lesson that an app prepared for a specific learner of Traditional Chinese in Taiwan.
You get everything that is true about the learner (profile, the situations they met and photographed, what they asked, what they already know, lessons they removed and why, notes about their mistakes), the pass/fail criteria, and the lesson. The lesson generator may have been given less information than you; judge the lesson against the learner as they really are.

1. phrases: for every phrase of the lesson, in order:
   - personal: true when the phrase serves this learner's actual situation: it comes from or is needed in a situation they met or asked for, addresses a question they asked or a mistake they keep making, or fits their stated needs. False when it is only generic survival language that ignores what is known about them.
   - violation: true when the phrase teaches something this learner should not get: an item they cannot have (diet, allergy) taught as something to order, a phrase they already know well (status got-it), a topic they removed as known or not interested, or a phrase in the wrong language, wrong script (Simplified characters) or far above their level. violationReason: a few words, or "" when there is none.
2. criteria: for every criterion, pass true or false, with one short sentence of evidence.
3. relevance: how well the whole lesson fits this learner, from 1 to 5:
   5 = clearly made for this learner: built on their real situations, questions or recurring mistakes, and respects every preference and constraint.
   4 = mostly personal and correct, with a minor generic or weak part.
   3 = plausible for any newcomer in Taiwan, but only loosely tied to this learner.
   2 = generic and misses an important current need, or breaks a minor constraint.
   1 = irrelevant to this learner, or contradicts what they need or avoid (for example a dismissed topic or a forbidden food).
   relevanceReason: one or two sentences.`;

// ---------------------------------------------------------------- calls

async function judgeCall(system: string, user: string, schema: object, name: string) {
  const client = getClient();
  const started = Date.now();
  const response = await client.chat.completions.create({
    model: judgeModel,
    messages: [{ role: "system", content: system }, { role: "user", content: user }],
    response_format: { type: "json_schema", json_schema: { name, strict: true, schema: schema as Record<string, unknown> } }
  });
  const content = response.choices[0]?.message.content;
  if (!content) throw new Error("empty judge answer");
  return { verdict: JSON.parse(content) as unknown, usage: response.usage, seconds: (Date.now() - started) / 1000 };
}

type Job = { part: "translate" | "lessons"; caseId: string; file: string; pass: number };

function shuffled<T>(items: T[]) {
  const copy = [...items];
  for (let index = copy.length - 1; index > 0; index--) {
    const other = Math.floor(Math.random() * (index + 1));
    [copy[index], copy[other]] = [copy[other], copy[index]];
  }
  return copy;
}

async function main() {
  const part = arg("part", "all");
  const passes = Number(arg("passes", "2"));
  const translateCases = readJson<{ defaultProfile: Record<string, string>; cases: Record<string, unknown>[] }>(join(casesDir, "translate_cases.json"));
  const lessonCases = readJson<{ defaultProfile: Record<string, string>; cases: Record<string, unknown>[] }>(join(casesDir, "lesson_cases.json"));

  const jobs: Job[] = [];
  for (const which of ["translate", "lessons"] as const) {
    if (part !== "all" && part !== which) continue;
    const dir = join(resultsDir, which);
    if (!exists(dir)) continue;
    for (const caseId of readdirSync(dir)) {
      for (const file of readdirSync(join(dir, caseId))) {
        for (let pass = 1; pass <= passes; pass++) jobs.push({ part: which, caseId, file, pass });
      }
    }
  }

  await pool(shuffled(jobs), 6, async (job) => {
    const out = join(resultsDir, "judge", job.part, job.caseId, job.file.replace(/\.json$/, `_p${job.pass}.json`));
    if (exists(out)) return;
    const result = readJson<Record<string, unknown>>(join(resultsDir, job.part, job.caseId, job.file));
    if (result.error) {
      writeJson(out, { skipped: "the run failed", error: result.error });
      return;
    }
    try {
      if (job.part === "translate") {
        const item = translateCases.cases.find((entry) => entry.id === job.caseId)!;
        const profile = { ...translateCases.defaultProfile, note: item.note };
        const request = {
          learner: profile,
          localTime: item.localTime,
          input: item.photo ? `a photo (${item.title})` : `typed text: ${item.text}`,
          howTheyWantedHelp: item.helpMode === "Custom prompt" ? `their own instruction: ${item.customInstruction}` : item.helpMode === "Translate only" ? "only a translation" : item.helpMode === "Help me order" ? "help choosing what to order and the phrase to order it" : "a translation and what to do next"
        };
        const user = [
          "LEARNER AND REQUEST:", JSON.stringify(request, null, 1),
          "", "REFERENCE CHECKLIST (items; prices as printed, null = not scored):", JSON.stringify(item.items, null, 1),
          "", "ITEMS WHOSE PRICE IS NOT VISIBLE ON THE PHOTO:", JSON.stringify(item.noPrice, null, 1),
          "", "CRITERIA:", JSON.stringify(item.criteria, null, 1),
          "", "ANSWER TO EVALUATE:", "<<<", String(result.rendered ?? ""), ">>>"
        ].join("\n");
        const judged = await judgeCall(translateRubric, user, translateSchema, "translate_verdict");
        writeJson(out, { judge: judgeModel, pass: job.pass, ...judged });
      } else {
        const item = lessonCases.cases.find((entry) => entry.id === job.caseId)! as Record<string, unknown> & { profile: Record<string, string> };
        const learner = {
          profile: { ...lessonCases.defaultProfile, ...item.profile },
          localTime: item.localTime,
          trigger: item.trigger === "request" ? `the learner asked for a lesson: "${item.wish}"` : "the learner opened the app and has no lesson waiting",
          encounters: item.encounters,
          phrasesAlreadyLearned: item.learned,
          dismissedLessons: item.dismissed,
          notesAboutTheLearner: item.notebook,
          pastMoments: item.memories
        };
        const lessons = (result.lessons as unknown[]) ?? [];
        const user = [
          "THE LEARNER (everything that is true about them):", JSON.stringify(learner, null, 1),
          "", "CRITERIA:", JSON.stringify(item.criteria, null, 1),
          "", "LESSON TO EVALUATE:", "<<<", JSON.stringify(lessons, null, 1), ">>>"
        ].join("\n");
        const judged = await judgeCall(lessonRubric, user, lessonSchema, "lesson_verdict");
        writeJson(out, { judge: judgeModel, pass: job.pass, ...judged });
      }
      console.log(`judged ${job.part} ${job.caseId} ${job.file} p${job.pass}`);
    } catch (error) {
      console.log(`judge FAILED ${job.part} ${job.caseId} ${job.file} p${job.pass}: ${error instanceof Error ? error.message : error}`);
    }
  });
}

main();
