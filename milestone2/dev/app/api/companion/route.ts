import OpenAI from "openai";
import { NextResponse } from "next/server";
import {
  dailyGoalOf,
  followUpJsonSchema,
  isScenario,
  learnJsonSchema,
  learnerForModel,
  maxCards,
  maxCustomPromptLength,
  maxHistoryEntries,
  maxImageLength,
  parseFollowUpResult,
  parseLearnResult,
  parseTranslationResult,
  translationJsonSchema,
  type CompanionRequest,
  type FollowUpModelInput,
  type LanguagePair,
  type LearnModelInput,
  type TranslateModelInput
} from "../../contract";
import { followUpSystemPrompt, learnSystemPrompt, translateSystemPrompt } from "./prompts";

// One strict JSON schema per action; the matching parser turns the model answer into a typed result.
type ResultSchema = typeof translationJsonSchema | typeof followUpJsonSchema | typeof learnJsonSchema;

function getClient() {
  if (!process.env.OPENAI_API_KEY) {
    throw new Error("OPENAI_API_KEY is not configured. Add it to milestone2/dev/.env.local.");
  }
  return new OpenAI({ apiKey: process.env.OPENAI_API_KEY });
}

type CallOptions = {
  /** The photo to attach, when the learner sent one instead of text. */
  image?: string;
  /** Low for translation, higher for cards, so the wording varies. */
  temperature: number;
  /** Room for a long menu translation, which must never be cut short. */
  maxTokens: number;
};

async function createStructuredResponse(
  client: OpenAI,
  name: string,
  schema: ResultSchema,
  system: string,
  user: unknown,
  options: CallOptions
): Promise<unknown> {
  const { image, temperature, maxTokens } = options;
  const response = await client.chat.completions.create({
    model: "gpt-4.1-mini",
    temperature,
    max_tokens: maxTokens,
    messages: [
      { role: "system", content: system },
      // With a photo: the JSON payload and the image in one user message.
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
  // Still unchecked JSON; the caller turns it into a typed result with the matching parser.
  return JSON.parse(content) as unknown;
}

export async function POST(request: Request) {
  try {
    const body = await request.json() as CompanionRequest;

    if (body.action === "translate") {
      const text = body.input?.text?.trim() ?? "";
      const image = body.input?.image?.trim() ?? "";
      const helpMode = body.help?.mode;
      const instruction = body.help?.instruction?.trim() ?? "";
      if ((!text && !image) || !body.profile || !helpMode) {
        return NextResponse.json({ error: "The text or a photo, a help mode, and a profile are required." }, { status: 400 });
      }
      if (!isScenario(helpMode)) {
        return NextResponse.json({ error: "Unknown help mode." }, { status: 400 });
      }
      if (image && !image.startsWith("data:image/")) {
        return NextResponse.json({ error: "The photo must be sent as an image data URL." }, { status: 400 });
      }
      if (image && image.length > maxImageLength) {
        return NextResponse.json({ error: "The photo is too large. Please try a smaller one." }, { status: 413 });
      }
      if (helpMode === "Custom prompt" && !instruction) {
        return NextResponse.json({ error: "Please write what the AI should do for the custom prompt." }, { status: 400 });
      }
      if (instruction.length > maxCustomPromptLength) {
        return NextResponse.json({ error: "The custom prompt is too long." }, { status: 400 });
      }
      if ((body.languages?.from?.length ?? 0) > 40 || (body.languages?.to?.length ?? 0) > 40 || (body.context?.localTime?.length ?? 0) > 80) {
        return NextResponse.json({ error: "Unknown language or context." }, { status: 400 });
      }

      const languages: LanguagePair = body.languages ?? { from: body.profile.learning, to: body.profile.native };
      // AI INPUT (translate): the shape of TranslateModelInput in app/contract.ts.
      const modelInput: TranslateModelInput = {
        languagePair: languages,
        helpMode,
        customInstruction: helpMode === "Custom prompt" ? instruction : undefined,
        text: image ? undefined : text,
        learner: learnerForModel(body.profile),
        context: body.context?.localTime?.trim() ? { localTime: body.context.localTime.trim() } : undefined
      };
      const result = await createStructuredResponse(
        getClient(),
        "translation",
        translationJsonSchema,
        translateSystemPrompt(helpMode, languages, body.profile),
        modelInput,
        // A translation must be faithful, not creative, and must fit a long menu.
        { image: image || undefined, temperature: 0.2, maxTokens: 8000 }
      );
      return NextResponse.json(parseTranslationResult(result));
    }

    if (body.action === "followUp") {
      const question = body.question?.trim() ?? "";
      if (!question || !body.encounter) {
        return NextResponse.json({ error: "Question and encounter context are required." }, { status: 400 });
      }
      const { languages: encounterLanguages, title, situation, original, translation, whatToDo } = body.encounter;
      // AI INPUT (followUp): the shape of FollowUpModelInput in app/contract.ts.
      const modelInput: FollowUpModelInput = {
        learner: learnerForModel(body.profile),
        encounter: { languages: encounterLanguages, title, situation, original, translation, whatToDo },
        conversation: Array.isArray(body.encounter.messages) ? body.encounter.messages : [],
        question
      };
      const result = await createStructuredResponse(
        getClient(),
        "follow_up",
        followUpJsonSchema,
        followUpSystemPrompt(body.profile, encounterLanguages),
        modelInput,
        { temperature: 0.3, maxTokens: 1200 }
      );
      return NextResponse.json(parseFollowUpResult(result));
    }

    if (body.action === "learn") {
      if (!body.profile) {
        return NextResponse.json({ error: "A profile is required to create cards." }, { status: 400 });
      }
      const count = Math.min(maxCards, Math.max(1, Number(body.count) || dailyGoalOf(body.profile)));
      // AI INPUT (learn): the shape of LearnModelInput in app/contract.ts.
      const modelInput: LearnModelInput = {
        learner: learnerForModel(body.profile),
        count,
        alreadyLearned: (Array.isArray(body.learned) ? body.learned : []).slice(0, maxCards * 4),
        encounters: (Array.isArray(body.history) ? body.history : []).slice(0, maxHistoryEntries)
      };
      const result = await createStructuredResponse(
        getClient(),
        "flashcards",
        learnJsonSchema,
        learnSystemPrompt(body.profile),
        modelInput,
        // Higher temperature: the cards should not repeat the same wording every time.
        { temperature: 0.8, maxTokens: 2500 }
      );
      return NextResponse.json(parseLearnResult(result));
    }

    return NextResponse.json({ error: "Unsupported action." }, { status: 400 });
  } catch (error) {
    const message = error instanceof Error ? error.message : "The AI request failed.";
    console.error("Companion AI request failed:", message);
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
