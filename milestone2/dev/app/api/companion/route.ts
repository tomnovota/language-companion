import OpenAI from "openai";
import { NextResponse } from "next/server";

const encounterSchema = {
  type: "object",
  additionalProperties: false,
  properties: {
    originalText: { type: "string" },
    title: { type: "string" },
    scenario: { type: "string" },
    translation: { type: "string" },
    advice: { type: "array", items: { type: "string" }, minItems: 1, maxItems: 4 },
    phrases: {
      type: "array",
      minItems: 3,
      maxItems: 5,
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
  required: ["originalText", "title", "scenario", "translation", "advice", "phrases"]
} as const;

const answerSchema = {
  type: "object",
  additionalProperties: false,
  properties: { answer: { type: "string" } },
  required: ["answer"]
} as const;

function getClient() {
  if (!process.env.OPENAI_API_KEY) {
    throw new Error("OPENAI_API_KEY is not configured. Add it to milestone2/dev/.env.local.");
  }
  return new OpenAI({ apiKey: process.env.OPENAI_API_KEY });
}

// Largest photo accepted, as the length of its data URL. Photos are resized in the browser
// to about 0.3-1 MB, so this only stops unexpectedly large uploads.
const maxImageLength = 8_000_000;

// Extra instructions for each help mode chosen in the "How should AI help?" menu.
// The keys must match the Scenario type in app/page.tsx; unknown modes fall back to Auto.
const scenarioInstructions: Record<string, string> = {
  Auto: "Detect what the learner is looking at and choose the most helpful mix of translation, explanation and advice.",
  "Just translate": "Focus on an accurate, complete translation that keeps the original order. Keep the advice to one short practical tip and the phrases to the most useful ones.",
  "What should I do?": "Explain the situation and write the advice as clear steps the learner can follow right now, for example how to order, pay or use the machine.",
  "Recommend for me": "Recommend specific options that fit the learner's profile and personal note (for example diet, allergies, budget or language level) and briefly say why. Clearly warn about options that do not fit.",
  "Help me say it": "Focus on what the learner needs to say or show. Make the phrases polite, simple and ready to say or show to staff, and use the advice to explain when to use each one."
};

async function createStructuredResponse(
  client: OpenAI,
  name: string,
  schema: typeof encounterSchema | typeof answerSchema,
  system: string,
  user: unknown,
  image?: string
) {
  const response = await client.chat.completions.create({
    model: "gpt-4.1-mini",
    messages: [
      { role: "system", content: system },
      // With a photo, the model gets the JSON data and the image in one message.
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
      action?: "translate" | "followUp";
      source?: string;
      image?: string;
      scenario?: string;
      profile?: { native: string; learning: string; country: string; reason: string; level: string; nationality: string; age: string; occupation: string; note: string; feedback: string };
      encounter?: { source: string; translation: string; advice: string[]; phrases: unknown[]; messages: { role: string; text: string }[] };
      question?: string;
    };

    if (body.action === "translate") {
      if ((!body.source?.trim() && !body.image) || !body.profile || !body.scenario) {
        return NextResponse.json({ error: "Source text or a photo, scenario, and profile are required." }, { status: 400 });
      }
      if (body.image && !body.image.startsWith("data:image/")) {
        return NextResponse.json({ error: "The photo must be sent as an image data URL." }, { status: 400 });
      }
      if (body.image && body.image.length > maxImageLength) {
        return NextResponse.json({ error: "The photo is too large. Please try a smaller one." }, { status: 413 });
      }
      const client = getClient();
      const result = await createStructuredResponse(
        client,
        "encounter",
        encounterSchema,
        "You are Lingo, a careful real-world language companion. Return practical, concise help for a traveler. Distinguish what the text literally says from advice about what to do. Never invent prices, ingredients, rules, or safety facts that are not supported by the input; clearly say when something is uncertain. Generate phrases in the learner's target language, with pronunciation appropriate to the learner's native language and level. Use the learner's travel reason and optional personal context when relevant, but do not expose or repeat sensitive personal details unnecessarily. The input is either typed text (source) or a photo of a menu, sign, label or instructions. For a photo, first read all visible text and return it in originalText exactly as written, one item per line, then base the translation and advice only on what is visible; if the photo has no readable text, return an empty originalText and say so in the translation. For typed text, return the source unchanged in originalText. In scenario, name the situation in a few words (for example 'Breakfast shop menu'), never the help mode. " +
          `Help mode "${body.scenario}": ${scenarioInstructions[body.scenario] ?? scenarioInstructions.Auto}`,
        { inputType: body.image ? "photo" : "text", source: body.source, helpMode: body.scenario, learner: body.profile },
        body.image
      );
      return NextResponse.json(result);
    }

    if (body.action === "followUp") {
      if (!body.question?.trim() || !body.encounter) {
        return NextResponse.json({ error: "Question and encounter context are required." }, { status: 400 });
      }
      const client = getClient();
      const result = await createStructuredResponse(
        client,
        "follow_up",
        answerSchema,
        "You are a supportive language companion. Answer the learner's follow-up using only the encounter context. Give a concise, actionable answer, include a target-language phrase when useful, and mention uncertainty instead of guessing.",
        { encounter: body.encounter, question: body.question }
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
