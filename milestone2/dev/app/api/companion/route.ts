import OpenAI from "openai";
import { NextResponse } from "next/server";

// AI OUTPUT (translate)
const encounterSchema = {
  type: "object",
  additionalProperties: false,
  properties: {
    title: { type: "string" },
    situation: { type: "string" },
    original: { type: "string" },
    translation: { type: "string" },
    whatToDo: { type: "string" }
  },
  required: ["title", "situation", "original", "translation", "whatToDo"]
} as const;

// AI OUTPUT (followUp)
const answerSchema = {
  type: "object",
  additionalProperties: false,
  properties: { answer: { type: "string" } },
  required: ["answer"]
} as const;

// AI OUTPUT (learn)
const cardsSchema = {
  type: "object",
  additionalProperties: false,
  properties: {
    cards: {
      type: "array",
      items: {
        type: "object",
        additionalProperties: false,
        properties: {
          target: { type: "string" },
          meaning: { type: "string" },
          pronunciation: { type: "string" },
          context: { type: "string" }
        },
        required: ["target", "meaning", "pronunciation", "context"]
      }
    }
  },
  required: ["cards"]
} as const;

function getClient() {
  if (!process.env.OPENAI_API_KEY) {
    throw new Error("OPENAI_API_KEY is not configured. Add it to milestone2/dev/.env.local.");
  }
  return new OpenAI({ apiKey: process.env.OPENAI_API_KEY });
}

// Max photo size (data URL length).
const maxImageLength = 8_000_000;

// Max length of the custom prompt.
const maxCustomPromptLength = 300;

type LearnerProfile = { native?: string; learning?: string; country?: string; reason?: string; level?: string; nationality?: string; age?: string; occupation?: string; note?: string; feedback?: string };

// Native language from the profile.
function nativeLanguageOf(profile?: LearnerProfile) {
  return profile?.native?.trim() || "English";
}

// Profile for the AI. The personalisation request is passed on so it can shape answers and cards.
function learnerFor(profile?: LearnerProfile) {
  if (!profile) return undefined;
  const { native, learning, country, reason, level, nationality, age, occupation, note, feedback } = profile;
  return { native, learning, country, reason, level, nationality, age, occupation, note, personalization: feedback?.trim() || undefined };
}

// Language rules: from → to, explanations in the native language.
function languageInstructions(languages: { from?: string; to?: string } | undefined, profile?: LearnerProfile) {
  const from = languages?.from?.trim() || profile?.learning || "Detect";
  const to = languages?.to?.trim() || nativeLanguageOf(profile);
  const source = from === "Detect" ? "Find out which language the text is in" : `The text is in ${from} (if it clearly is not, say so in whatToDo)`;
  return `${source}. Write the translation in ${to}. Write whatToDo in ${nativeLanguageOf(profile)}, the learner's native language, even when the translation is in another language.`;
}

// whatToDo format per help mode (keys = Scenario in page.tsx).
const scenarioInstructions: Record<string, string> = {
  Auto: "Choose the most helpful form: for menus and products, recommendations as a list marked ✅ fits the learner, ⚠️ might not fit or not sure, ❌ does not fit; for machines, forms and procedures, numbered steps; for signs and notices, a few short tips.",
  "Just translate": "The learner only wants the translation: keep whatToDo to one short practical tip, or leave it empty.",
  "What should I do?": "Write whatToDo as numbered steps the learner can follow right now, for example how to order, pay or use the machine.",
  "Recommend for me": "Write whatToDo as a list of options judged against the learner's profile and personal note (diet, allergies, budget, language level): ✅ fits, ⚠️ might not fit or not sure, ❌ does not fit, each with a short reason.",
  "Help me say it": "Write whatToDo as 2 to 4 polite, simple phrases the learner can say or show to staff: each phrase in bold in the target language, then its pronunciation and meaning, and when to use it.",
  "Custom prompt": "Answer the learner's own instruction in customInstruction directly, as far as it fits the rules above, in the Markdown form that suits it best (steps, a list, phrases or short text)."
};

// AI INPUT (translate): system prompt.
function translationInstructions(helpMode: string, languages: { from?: string; to?: string } | undefined, profile?: LearnerProfile) {
  return [
    "You are a careful real-world language companion for travelers and newcomers.",
    "Return three Markdown texts: original, translation and whatToDo.",
    "original: the original text. For a photo, read all visible text (menu, sign, label, instructions); for typed text, use the learner's text. Keep every word exactly as written. If the photo has no readable text, say so in one short sentence.",
    "Always add Markdown structure to original and translation in the same way: every section or category name becomes a heading (## Name) and every item, price or line under it becomes a list item (- …); a plain sentence or paragraph stays plain text.",
    "translation: a pure and complete translation of the original with exactly the same structure: the same headings, items, prices and notes (like '(起司+10)') in the same order.",
    "Never summarize, group, shorten or skip anything in the translation, even when the text is long; summaries and advice belong in whatToDo only.",
    "Translate dishes and products by what they are, not character by character (for example 肉鬆 is dried shredded meat floss); if a name has no good translation, keep it and add a short explanation in brackets.",
    `whatToDo: practical help about the text in the form given by the help mode below, as Markdown (lists with - or 1., bold for important words). Give at most 3 tips in total (3 bullets, 3 numbered steps or 3 phrases) and keep only the most useful ones. Write a phrase the learner can say in bold in ${profile?.learning || "the target language"} (use exactly this language and script), with its pronunciation and meaning.`,
    languageInstructions(languages, profile),
    "Never invent prices, ingredients, rules or safety facts that are not in the input; say clearly when something is uncertain. With diets and allergies be careful: if an item might contain something the learner avoids, say so.",
    "Use the learner profile and the context (local time) when they help, but do not repeat sensitive personal details.",
    `title: a short title for this encounter; situation: the situation in a few words (for example 'Taiwanese breakfast shop menu'), never the help mode. Write both in ${nativeLanguageOf(profile)}.`,
    `Help mode "${helpMode}": ${scenarioInstructions[helpMode] ?? scenarioInstructions.Auto}`,
    // Key rules repeated at the end (followed more reliably).
    `Most important: the translation is complete and in ${languages?.to?.trim() || nativeLanguageOf(profile)}; original and translation use ## headings for sections and - list items for items; whatToDo is in ${nativeLanguageOf(profile)}.`
  ].join(" ");
}

// AI INPUT (learn): system prompt for Anki-style cards built from the profile and the encounters.
function learnInstructions(profile: LearnerProfile, count?: number, known?: string[]) {
  const native = nativeLanguageOf(profile);
  const learning = profile.learning?.trim() || "the target language";
  const total = Math.min(Math.max(count ?? 6, 1), 30);
  const setting = [profile.country && `staying in ${profile.country}`, profile.reason && `there for ${profile.reason}`, profile.note && `personal notes: ${profile.note}`].filter(Boolean).join(", ");
  return [
    `You prepare Anki-style flashcards for a ${profile.level || "beginner"} learner. The learner's native language is ${native} and the language being learned is ${learning}${setting ? `, ${setting}` : ""}.`,
    `Return exactly ${total} cards with single words or short phrases the learner can reuse in daily life (ordering, paying, asking for help, reading signs, small talk).`,
    known?.length ? `The learner already has these cards, so do not repeat them or make near-duplicates: ${known.slice(0, 60).join(", ")}.` : "",
    profile.feedback?.trim() ? `The learner asked to personalise the app like this: ${profile.feedback}. Follow it whenever it applies to the cards.` : "",
    "Base the selection on the saved encounters and the learner's questions when they are given: prefer words and phrases that appear there or would have helped in those situations, and skip duplicates.",
    "If there are no encounters, choose the most useful everyday phrases for the learner's destination and reason for staying.",
    `target: only the word or short phrase in ${learning}, in the script of that language, without translation or brackets.`,
    `meaning: a short, natural translation into ${native}.`,
    `pronunciation: how a ${native} speaker can say it. Give the standard romanisation for non-Latin scripts and add a simple phonetic respelling, for example "wǒ yào (wor yow)". Mark tones or stress where the language needs them.`,
    `context: one short sentence in ${native} describing the situation from the encounters where the card is useful, for example "For ordering breakfast at a small shop."`,
    "Never invent personal facts and do not repeat sensitive details from the profile."
  ].join(" ");
}

async function createStructuredResponse(
  client: OpenAI,
  name: string,
  schema: typeof encounterSchema | typeof answerSchema | typeof cardsSchema,
  system: string,
  user: unknown,
  image?: string
) {
  const response = await client.chat.completions.create({
    model: "gpt-4.1-mini",
    messages: [
      { role: "system", content: system },
      // With a photo: data + image in one message.
      image
        ? { role: "user", content: [{ type: "text", text: JSON.stringify(user) }, { type: "image_url", image_url: { url: image } }] }
        : { role: "user", content: JSON.stringify(user) }
    ],
    response_format: {
      type: "json_schema",
      json_schema: { name, strict: true, schema }
    }
  });
  const content = response.choices[0]?.message.content;
  if (!content) throw new Error("The AI returned an empty response.");
  return JSON.parse(content);
}

export async function POST(request: Request) {
  try {
    const body = await request.json() as {
      action?: "translate" | "followUp" | "learn";
      source?: string;
      image?: string;
      customPrompt?: string;
      languages?: { from?: string; to?: string };
      context?: { localTime?: string };
      scenario?: string;
      profile?: LearnerProfile;
      encounter?: { original: string; translation: string; whatToDo: string; messages: { role: string; text: string }[] };
      question?: string;
      count?: number;
      known?: string[];
      encounters?: { title?: string; situation?: string; translation?: string; whatToDo?: string; questions?: string[] }[];
    };

    if (body.action === "translate") {
      if ((!body.source?.trim() && !body.image) || !body.profile || !body.scenario) {
        return NextResponse.json({ error: "Source text or a photo, scenario, and profile are required." }, { status: 400 });
      }
      if (body.image && !body.image.startsWith("data:image/")) {
        return NextResponse.json({ error: "The photo must be sent as an image data URL." }, { status: 400 });
      }
      if (body.scenario === "Custom prompt" && !body.customPrompt?.trim()) {
        return NextResponse.json({ error: "Please write what the AI should do for the custom prompt." }, { status: 400 });
      }
      if (body.customPrompt && body.customPrompt.length > maxCustomPromptLength) {
        return NextResponse.json({ error: "The custom prompt is too long." }, { status: 400 });
      }
      if ((body.languages?.from?.length ?? 0) > 40 || (body.languages?.to?.length ?? 0) > 40 || (body.context?.localTime?.length ?? 0) > 80) {
        return NextResponse.json({ error: "Unknown language or context." }, { status: 400 });
      }
      if (body.image && body.image.length > maxImageLength) {
        return NextResponse.json({ error: "The photo is too large. Please try a smaller one." }, { status: 413 });
      }
      const client = getClient();
      const result = await createStructuredResponse(
        client,
        "encounter",
        encounterSchema, 
        translationInstructions(body.scenario, body.languages, body.profile),
        // AI INPUT (translate)
        {
          inputType: body.image ? "photo" : "text",
          text: body.source,
          helpMode: body.scenario,
          customInstruction: body.scenario === "Custom prompt" ? body.customPrompt : undefined,
          languages: body.languages,
          learner: learnerFor(body.profile),
          context: body.context
        },
        body.image
      );
      return NextResponse.json(result);
    }

    if (body.action === "followUp") {
      if (!body.question?.trim() || !body.encounter) {
        return NextResponse.json({ error: "Question and encounter context are required." }, { status: 400 });
      }
      const client = getClient();
      const { original, translation, whatToDo, messages } = body.encounter;
      const result = await createStructuredResponse(
        client,
        "follow_up",
        answerSchema,
        // AI INPUT (followUp)
        `You are a supportive language companion. Answer the learner's follow-up using only the encounter context. Always answer in ${nativeLanguageOf(body.profile)}, the learner's native language, even when the question is written without accents or mixes languages. Give a concise, actionable answer in Markdown, include a target-language phrase when useful, and mention uncertainty instead of guessing.`,
        { encounter: { original, translation, whatToDo, previousQuestions: messages }, question: body.question, learner: learnerFor(body.profile) }
      );
      return NextResponse.json(result);
    }

    if (body.action === "learn") {
      if (!body.profile) {
        return NextResponse.json({ error: "A profile is required to create cards." }, { status: 400 });
      }
      if (body.encounters && !Array.isArray(body.encounters)) {
        return NextResponse.json({ error: "Unknown encounter list." }, { status: 400 });
      }
      const client = getClient();
      const result = await createStructuredResponse(
        client,
        "flashcards",
        cardsSchema,
        learnInstructions(body.profile, body.count, body.known),
        // AI INPUT (learn)
        { learner: learnerFor(body.profile), count: body.count ?? 6, known: body.known ?? [], encounters: body.encounters ?? [] }
      );
      return NextResponse.json(result);
    }

    return NextResponse.json({ error: "Unsupported action." }, { status: 400 });
  } catch (error) {
    const message = error instanceof Error ? error.message : "The AI request failed.";
    console.error("Companion AI request failed:", message);
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
