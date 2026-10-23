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
    insight: {
      type: "object",
      additionalProperties: false,
      properties: {
        style: { type: "string", enum: ["steps", "recommendations", "tips", "phrases"] },
        summary: { type: "string" },
        items: {
          type: "array",
          maxItems: 6,
          items: {
            type: "object",
            additionalProperties: false,
            properties: {
              title: { type: "string" },
              detail: { type: "string" },
              tag: { type: "string", enum: ["good", "caution", "avoid", ""] }
            },
            required: ["title", "detail", "tag"]
          }
        }
      },
      required: ["style", "summary", "items"]
    },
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
  required: ["originalText", "title", "scenario", "translation", "insight", "phrases"]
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

// Longest custom instruction for the "Custom prompt" help mode. It is sent to the AI as data
// in the user message, not added to the system prompt, so it cannot replace the rules there.
const maxCustomPromptLength = 300;

// The learner's native language: translation, explanations and answers are written in it.
// The name is put straight into the instructions, which the AI follows more reliably.
function nativeLanguageOf(profile?: { native?: string }) {
  return profile?.native?.trim() || "English";
}

// Which language to translate from and into (chosen on the Translate screen, by default the profile's
// learning → native language). Explanations always stay in the learner's native language.
function languageInstructions(languages: { from?: string; to?: string } | undefined, profile?: { native?: string; learning?: string }) {
  const from = languages?.from?.trim() || profile?.learning || "Detect";
  const to = languages?.to?.trim() || nativeLanguageOf(profile);
  const source = from === "Detect" ? "Find out which language the text is in" : `The text is in ${from} (if it clearly is not, say so in the insight)`;
  return `${source}. Write the translation in ${to}. Write the insight (summary, titles and details) and every explanation in ${nativeLanguageOf(profile)}, the learner's native language, even when the translation is in another language.`;
}

// Help modes with a fixed insight style; Auto (and any unknown mode) lets the AI choose.
const scenarioStyles: Record<string, string> = {
  "Just translate": "tips",
  "What should I do?": "steps",
  "Recommend for me": "recommendations",
  "Help me say it": "phrases"
};

// Most insight items allowed per style (just one tip; phrase cards show the phrases, not items).
const styleMaxItems: Record<string, number> = { tips: 1, phrases: 0 };

// Encounter schema for one request. When the help mode has a fixed style, the schema allows
// only that style (and its number of items), so the AI cannot answer in a different way.
function encounterSchemaFor(scenario: string) {
  const style = scenarioStyles[scenario];
  if (!style) return encounterSchema;
  const insight = encounterSchema.properties.insight;
  const items = { ...insight.properties.items, maxItems: styleMaxItems[style] ?? insight.properties.items.maxItems };
  return {
    ...encounterSchema,
    properties: {
      ...encounterSchema.properties,
      insight: { ...insight, properties: { ...insight.properties, style: { type: "string", enum: [style] }, items } }
    }
  } as unknown as typeof encounterSchema;
}

// Extra instructions for each help mode chosen in the "How should AI help?" menu.
// The keys must match the Scenario type in app/page.tsx; unknown modes fall back to Auto.
const scenarioInstructions: Record<string, string> = {
  Auto: "Detect what the learner is looking at and choose the insight style that helps most: recommendations for menus and products, steps for machines, forms and procedures, tips for signs and notices.",
  "Just translate": "Focus on an accurate, complete translation that keeps the original order. Use the tips style with at most one short practical tip, or none.",
  "What should I do?": "Use the steps style: clear steps the learner can follow right now, for example how to order, pay or use the machine. The item title is the action in one or two words, the detail says how.",
  "Recommend for me": "Use the recommendations style: one item per option, judged against the learner's profile and personal note (for example diet, allergies, budget or language level). Tag options that fit as good, options that might not fit as caution, options that do not fit as avoid, and say why in the detail.",
  "Custom prompt": "Answer the learner's own instruction in customInstruction directly, as far as it fits the rules above. Choose the insight style from what it asks for: phrases when the learner wants to say or ask something, steps when they want to know how to do something, recommendations when they want to choose between options, tips otherwise.",
  "Help me say it": "Use the phrases style with empty items: put polite, simple phrases that are ready to say or show to staff into phrases, and use the summary to say when to use them."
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
      customPrompt?: string;
      languages?: { from?: string; to?: string };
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
      if (body.scenario === "Custom prompt" && !body.customPrompt?.trim()) {
        return NextResponse.json({ error: "Please write what the AI should do for the custom prompt." }, { status: 400 });
      }
      if (body.customPrompt && body.customPrompt.length > maxCustomPromptLength) {
        return NextResponse.json({ error: "The custom prompt is too long." }, { status: 400 });
      }
      if ((body.languages?.from?.length ?? 0) > 40 || (body.languages?.to?.length ?? 0) > 40) {
        return NextResponse.json({ error: "Unknown language." }, { status: 400 });
      }
      if (body.image && body.image.length > maxImageLength) {
        return NextResponse.json({ error: "The photo is too large. Please try a smaller one." }, { status: 413 });
      }
      const client = getClient();
      const result = await createStructuredResponse(
        client,
        "encounter",
        encounterSchemaFor(body.scenario),
        `You are Lingo, a careful real-world language companion. Return practical, concise help for a traveler. Distinguish what the text literally says (translation) from the help about it (insight). The translation is a pure translation of the whole original, line by line: the same lines in the same order, with every item, price and note (like '(起司+10)'). Never summarize, group, shorten or skip items in the translation, even when the text is long; summaries and advice belong in the insight only. Translate dishes and products by what they are, not character by character (for example 肉鬆 is dried shredded meat floss); if a name has no good translation, keep the original name and add a short explanation in brackets. In insight, items are short: the title has a few words (for a dish or product, the original name and its name in the learner's native language), the detail is one sentence; tag items only in the recommendations style (good = fits the learner, caution = might not fit or you are not sure, avoid = clearly does not fit, for example meat for a vegetarian), otherwise leave the tag empty. With diets and allergies, be careful: if an item might contain something the learner avoids, tag it caution, not good. Never invent prices, ingredients, rules, or safety facts that are not supported by the input; clearly say when something is uncertain. ${languageInstructions(body.languages, body.profile)} Generate phrases in the learner's target language (learner.learning), with pronunciation appropriate to the learner's native language and level, and give their meaning in the native language. Use the learner's travel reason and optional personal context when relevant, but do not expose or repeat sensitive personal details unnecessarily. The input is either typed text (source) or a photo of a menu, sign, label or instructions. For a photo, first read all visible text and return it in originalText exactly as written, one item per line, then base the translation and advice only on what is visible; if the photo has no readable text, return an empty originalText and say so in the translation. For typed text, return the source unchanged in originalText. In scenario, name the situation in a few words (for example 'Breakfast shop menu'), never the help mode. ` +
          `Help mode "${body.scenario}": ${scenarioInstructions[body.scenario] ?? scenarioInstructions.Auto}`,
        { inputType: body.image ? "photo" : "text", source: body.source, helpMode: body.scenario, languages: body.languages, customInstruction: body.scenario === "Custom prompt" ? body.customPrompt : undefined, learner: body.profile },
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
        `You are a supportive language companion. Answer the learner's follow-up using only the encounter context. Always answer in ${nativeLanguageOf(body.profile)}, the learner's native language, even when the question is written without accents or mixes languages. Give a concise, actionable answer, include a target-language phrase when useful, and mention uncertainty instead of guessing.`,
        { encounter: body.encounter, question: body.question, learner: body.profile }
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
