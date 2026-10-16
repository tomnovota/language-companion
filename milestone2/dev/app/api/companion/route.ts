import OpenAI from "openai";
import { NextResponse } from "next/server";

const encounterSchema = {
  type: "object",
  additionalProperties: false,
  properties: {
    title: { type: "string" },
    scenario: { type: "string" },
    translation: { type: "string" },
    advice: { type: "array", items: { type: "string" }, minItems: 2, maxItems: 4 },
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
  required: ["title", "scenario", "translation", "advice", "phrases"]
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

async function createStructuredResponse(
  client: OpenAI,
  name: string,
  schema: typeof encounterSchema | typeof answerSchema,
  system: string,
  user: unknown
) {
  const response = await client.chat.completions.create({
    model: "gpt-4.1-mini",
    messages: [
      { role: "system", content: system },
      { role: "user", content: JSON.stringify(user) }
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
      scenario?: string;
      profile?: { native: string; learning: string; country: string; reason: string; level: string; nationality: string; age: string; occupation: string; note: string; feedback: string };
      encounter?: { source: string; translation: string; advice: string[]; phrases: unknown[]; messages: { role: string; text: string }[] };
      question?: string;
    };

    if (body.action === "translate") {
      if (!body.source?.trim() || !body.profile || !body.scenario) {
        return NextResponse.json({ error: "Source text, scenario, and profile are required." }, { status: 400 });
      }
      const client = getClient();
      const result = await createStructuredResponse(
        client,
        "encounter",
        encounterSchema,
        "You are Lingo, a careful real-world language companion. Return practical, concise help for a traveler. Distinguish what the text literally says from advice about what to do. Never invent prices, ingredients, rules, or safety facts that are not supported by the input; clearly say when something is uncertain. Generate phrases in the learner's target language, with pronunciation appropriate to the learner's native language and level. Use the learner's travel reason and optional personal context when relevant, but do not expose or repeat sensitive personal details unnecessarily.",
        { source: body.source, requestedScenario: body.scenario, learner: body.profile }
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
