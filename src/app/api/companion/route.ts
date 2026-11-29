import type OpenAI from "openai";
import type { SupabaseClient } from "@supabase/supabase-js";
import { getClient } from "../openai";
import { moderate } from "../moderation";
import { memoryFor } from "../agent/context";
import { supabaseStore } from "../agent/memory";
import { NextResponse } from "next/server";
import { photoBucket } from "../../supabaseClient";
import { createUserClient } from "../../supabaseServer";
import { translateForRequest } from "../../i18n/server";
import {
  dailyGoalOf,
  followUpJsonSchema,
  interpretJsonSchema,
  isDismissReason,
  isLessonTrigger,
  isScenario,
  learnJsonSchema,
  learnerForModel,
  nativeLanguageOf,
  lessonsJsonSchema,
  maxCards,
  maxDismissed,
  maxLessons,
  maxCustomPromptLength,
  maxHistoryEntries,
  maxDialogueContext,
  maxImageLength,
  maxImages,
  maxUtteranceLength,
  parseFollowUpResult,
  parsePronunciationResult,
  learningLanguageOf,
  maxAudioLength,
  type PronunciationModelInput,
  parseSimulationResult,
  simulationJsonSchema,
  simulationSteps,
  documentTaskCount,
  isSimulationKind,
  parseInterpretResult,
  parseSummaryResult,
  parseLearnResult,
  parseLessonsResult,
  parseScenePart,
  piecesAsText,
  parseWarmupResult,
  summaryJsonSchema,
  translationJsonSchema,
  warmupJsonSchema,
  buildLength,
  isPlayableGame,
  maxReviewPhrases,
  playableGames,
  maxTutorContext,
  tutorKinds,
  type CompanionRequest,
  type BuildExercise,
  type SimulationModelInput,
  type SimulationResult,
  type SimulationStep,
  type DocumentTask,
  type SimulationDocument,
  type MiniGame,
  type WarmupResult,
  type FollowUpModelInput,
  type InterpretModelInput,
  type LanguagePair,
  type Profile,
  type LearnModelInput,
  type LessonsModelInput,
  type SummaryModelInput,
  type TranslationResult,
  type TranslateModelInput,
  type TutorKind,
  type TutorModelInput,
  type WarmupModelInput
} from "../../contract";
import { withMemory, pronunciationSystemPrompt, simulationSystemPrompt, followUpSystemPrompt, interpretSystemPrompt, learnSystemPrompt, lessonsSystemPrompt, miniGameDescriptions, summarySystemPrompt, translateSystemPrompt, tutorSystemPrompt, warmupSystemPrompt } from "./prompts";

// Several photos are read one request each, at the same time; a long menu can take a while.
export const maxDuration = 60;

// AI requests one user may make per day; the API key is the app's, so its use is limited.
const dailyRequestLimit = Number(process.env.DAILY_REQUEST_LIMIT) || 100;

// One strict JSON schema per action; the matching parser turns the model answer into a typed result.
type ResultSchema = typeof translationJsonSchema | typeof followUpJsonSchema | typeof learnJsonSchema | typeof interpretJsonSchema | typeof summaryJsonSchema | typeof lessonsJsonSchema | typeof warmupJsonSchema | typeof simulationJsonSchema;


type CallOptions = {
  /** The photos to attach, in order, when the learner sent photos. */
  images?: string[];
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
  const { images = [], temperature, maxTokens } = options;
  const response = await client.chat.completions.create({
    model: "gpt-4.1-mini",
    temperature,
    max_tokens: maxTokens,
    messages: [
      { role: "system", content: system },
      // With photos: the JSON payload and the images, in order, in one user message. "high" detail
      // makes the model read the photo at full resolution (up to 2048 px), which small menu text needs.
      images.length > 0
        ? { role: "user", content: [{ type: "text", text: JSON.stringify(user) }, ...images.map((url) => ({ type: "image_url" as const, image_url: { url, detail: "high" as const } }))] }
        : { role: "user", content: JSON.stringify(user) }
    ],
    response_format: {
      type: "json_schema",
      json_schema: { name, strict: true, schema }
    }
  });
  const choice = response.choices[0];
  // The answer hit the token limit and its JSON is cut off: say so instead of failing to parse it.
  if (choice?.finish_reason === "length") {
    throw new Error("The answer was too long and got cut off. Try a photo with less text, or photograph the page in parts.");
  }
  const content = choice?.message.content;
  if (!content) throw new Error("The AI returned an empty response.");
  // Still unchecked JSON; the caller turns it into a typed result with the matching parser.
  return JSON.parse(content) as unknown;
}

// The most gpt-4.1-mini can write in one answer. Only the tokens actually written are paid for.
const maxTranslationTokens = 32768;

// The audio model that listens to a spoken try. gpt-audio-1.5 judged our test recordings better
// than gpt-audio-mini. It cannot be held to a JSON schema, so its answer is read with looseJson.
const pronunciationModel = "gpt-audio-1.5";

// The JSON object in a model answer that may have text or a code fence around it.
/** What a lesson is about, as a query for its memories: the title and the phrases. */
function lessonQuery(title: unknown, phrases: { target?: unknown; meaning?: unknown }[]) {
  return [String(title ?? ""), ...phrases.slice(0, 12).map((phrase) => `${String(phrase?.target ?? "")} ${String(phrase?.meaning ?? "")}`)].join("\n");
}

function looseJson(content: string | null | undefined): unknown {
  const start = content?.indexOf("{") ?? -1;
  const end = content?.lastIndexOf("}") ?? -1;
  if (!content || start < 0 || end < start) throw new Error("The AI returned no answer to the recording.");
  return JSON.parse(content.slice(start, end + 1)) as unknown;
}

// The options in random order: the model tends to put the right answer first.
function shuffled<T>(items: T[]) {
  const copy = [...items];
  for (let index = copy.length - 1; index > 0; index--) {
    const other = Math.floor(Math.random() * (index + 1));
    [copy[index], copy[other]] = [copy[other], copy[index]];
  }
  return copy;
}

// Compares two texts without spaces and punctuation, so pieces joined with or without spaces
// still match the phrase ("我 要 這個" = "我要這個。", "can I pay" = "Can I pay?").
const bare = (text: string) => text.toLowerCase().replace(/[\s.,!?;:'"()\-。，、！？：；（）「」『』《》…·～]/g, "");

// Keeps only build exercises the browser can check: at least two pieces that together give the
// phrase, and extra pieces that are not pieces of the phrase.
function checkableBuild(exercise: BuildExercise): BuildExercise[] {
  const pieces = exercise.pieces.map((piece) => piece.trim()).filter(Boolean);
  if (pieces.length < 2 || bare(pieces.join("")) !== bare(exercise.phrase)) return [];
  const extras = Array.from(new Set(exercise.extras.map((piece) => piece.trim()).filter((piece) => piece && !pieces.includes(piece)))).slice(0, 2);
  return [{ ...exercise, pieces, extras }];
}

// Keeps only simulation steps the browser can play: a goal, a reply, and among at least two
// different answers exactly one right one (the first, if the AI marked more). Answers come back shuffled.
function playableStep(step: SimulationStep): SimulationStep[] {
  const seen = new Set<string>();
  const options = step.options.filter((option) => option.text && !seen.has(option.text) && Boolean(seen.add(option.text)));
  const firstRight = options.findIndex((option) => option.right);
  const kept = options.filter((option, index) => !option.right || index === firstRight);
  if (!step.goal || !step.reply.text || firstRight < 0 || kept.length < 2) return [];
  return [{ ...step, options: shuffled(kept) }];
}

// Text in Chinese, Japanese or Korean script. The scene, the partner's role and the goals are in the
// learner's native language; when it is not one of these and they are, the AI wrote them in the wrong language.
const eastAsianScript = /[\u3040-\u30ff\u3400-\u9fff\uac00-\ud7af]/;
function simulationInWrongLanguage(result: SimulationResult, profile: Profile) {
  if (/chinese|japanese|korean|中文|日本|한국/i.test(nativeLanguageOf(profile))) return false;
  return [result.scene, result.partner.role, ...result.steps.map((step) => step.goal), ...result.tasks.map((task) => task.prompt)].some((text) => eastAsianScript.test(text));
}

// Keeps the parts of a document that can be shown and tapped: unique ids, text, sections with items.
function playableDocument(document: SimulationDocument | undefined): SimulationDocument | undefined {
  if (!document) return undefined;
  const seen = new Set<string>();
  const fresh = (id: string) => Boolean(id) && !seen.has(id) && Boolean(seen.add(id));
  const sections = document.sections
    .filter((section) => fresh(section.id))
    .map((section) => ({ ...section, items: section.items.filter((item) => item.text && fresh(item.id)) }))
    .filter((section) => section.items.length > 0);
  return sections.length > 0 ? { ...document, sections } : undefined;
}

// Keeps a task only when the browser can check it against the document: its parts exist, a read
// task has its right answer among different options (shuffled here), and a decision on a menu can
// be made within the budget.
function playableTask(task: DocumentTask, document: SimulationDocument): DocumentTask[] {
  const sections = new Map(document.sections.map((section) => [section.id, section]));
  const ids = new Set(document.sections.flatMap((section) => [section.id, ...section.items.map((item) => item.id)]));
  const items = new Set(document.sections.flatMap((section) => section.items.map((item) => item.id)));
  const targets = task.targets.filter((id) => ids.has(id));
  if (!task.prompt) return [];
  if (task.kind === "find") return targets.length > 0 ? [{ ...task, targets, options: [], pickFrom: [] }] : [];
  if (task.kind === "check") return targets.length > 0 && (task.answer === 0 || task.answer === 1) ? [{ ...task, targets, options: [], pickFrom: [] }] : [];
  if (task.kind === "read") {
    const options = Array.from(new Set(task.options));
    const right = task.options[task.answer];
    if (options.length < 2 || !right) return [];
    const order = shuffled(options);
    return [{ ...task, options: order, answer: order.indexOf(right), targets: [], pickFrom: [] }];
  }
  // decide: one item from each listed section within the budget, or exactly the targets.
  const pickFrom = Array.from(new Set(task.pickFrom)).filter((id) => sections.get(id)?.items.some((item) => item.price > 0));
  if (pickFrom.length > 0) {
    const cheapest = pickFrom.reduce((sum, id) => sum + Math.min(...sections.get(id)!.items.filter((item) => item.price > 0).map((item) => item.price)), 0);
    return task.budget === 0 || cheapest <= task.budget ? [{ ...task, pickFrom, targets: [], options: [] }] : [];
  }
  const exact = Array.from(new Set(targets.filter((id) => items.has(id))));
  return exact.length > 0 ? [{ ...task, targets: exact, options: [], pickFrom: [], budget: 0 }] : [];
}

// A photo is sent as the storage path the browser uploaded it to: a JPEG in the user's own folder.
function photoProblem(path: string, userId: string) {
  if (!new RegExp(`^${userId}/[0-9a-f-]{36}\\.jpg$`).test(path)) return "The photo must be uploaded to your photo folder first.";
  return "";
}

// Reads an uploaded photo from storage (as the user, so only their own photos can be read) and
// returns it as a data URL for the model.
async function readPhoto(supabase: SupabaseClient, path: string) {
  const { data, error } = await supabase.storage.from(photoBucket).download(path);
  if (error || !data) throw new Error("The photo could not be read. Please take it again.");
  const url = `data:image/jpeg;base64,${Buffer.from(await data.arrayBuffer()).toString("base64")}`;
  if (url.length > maxImageLength) throw new Error("The photo is too large. Please try a smaller one.");
  return url;
}

export async function POST(request: Request) {
  // In development, each request logs its action and how long it took, and how much of it was memory.
  const started = Date.now();
  let action = "?";
  let memoryTime = 0;
  try {
    // Only signed-in users may use the AI, and only so many times a day.
    const supabase = createUserClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) {
      return NextResponse.json({ error: translateForRequest("errors.sessionExpired") }, { status: 401 });
    }
    const { data: requestsToday, error: usageError } = await supabase.rpc("count_request");
    if (usageError) throw new Error(`Could not check the daily limit: ${usageError.message}`);
    if (Number(requestsToday) > dailyRequestLimit) {
      return NextResponse.json({ error: translateForRequest("errors.dailyLimit", { limit: dailyRequestLimit }) }, { status: 429 });
    }

    const body = await request.json() as CompanionRequest;
    action = String(body.action);
    // What the app remembers about the learner, for the request's model input (context builder).
    const store = supabaseStore(supabase, user.id);
    const remembered = async (query?: string) => {
      const start = Date.now();
      try {
        return await memoryFor(store, query);
      } finally {
        memoryTime += Date.now() - start;
      }
    };
    // Guardrail: what the learner writes in their own words is checked before it reaches the
    // model. Only the categories are logged, never the text.
    const refused = async (text: string) => {
      const flagged = await moderate(getClient(), text);
      if (flagged.length === 0) return null;
      console.warn(`Moderation stopped a ${action} text: ${flagged.join(", ")}`);
      return NextResponse.json({ error: translateForRequest("errors.textRefused") }, { status: 400 });
    };

    if (body.action === "translate") {
      const text = body.input?.text?.trim() ?? "";
      const images = (Array.isArray(body.input?.images) ? body.input.images : []).filter((item): item is string => typeof item === "string" && item.length > 0);
      const helpMode = body.help?.mode;
      const instruction = body.help?.instruction?.trim() ?? "";
      if ((!text && images.length === 0) || !body.profile || !helpMode) {
        return NextResponse.json({ error: "The text or a photo, a help mode, and a profile are required." }, { status: 400 });
      }
      if (!isScenario(helpMode)) {
        return NextResponse.json({ error: "Unknown help mode." }, { status: 400 });
      }
      if (images.length > maxImages) {
        return NextResponse.json({ error: `Please send at most ${maxImages} photos at once.` }, { status: 400 });
      }
      const badPhoto = images.map((path) => photoProblem(path, user.id)).find(Boolean);
      if (badPhoto) return NextResponse.json({ error: badPhoto }, { status: 400 });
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
        text: images.length > 0 ? undefined : text,
        photoCount: images.length > 0 ? 1 : undefined,
        learner: learnerForModel(body.profile),
        context: body.context?.localTime?.trim() ? { localTime: body.context.localTime.trim() } : undefined
      };
      const client = getClient();
      // Only the notebook: what the photo says is known only after the translation.
      const [photoUrls, memory] = await Promise.all([Promise.all(images.map((path) => readPhoto(supabase, path))), remembered()]);
      modelInput.memory = memory;
      const systemPrompt = withMemory(translateSystemPrompt(helpMode, languages, body.profile), modelInput);
      // One request per photo (or one for the text), all at the same time. Each answer covers one
      // photo only, so it stays well below the output limit and comes back sooner.
      // A translation must be faithful, not creative, and must fit a long menu.
      const parts = await Promise.all((photoUrls.length > 0 ? photoUrls.map((photo) => [photo]) : [[]]).map(async (photo) => {
        const part = parseScenePart(await createStructuredResponse(client, "translation", translationJsonSchema, systemPrompt, modelInput, { images: photo, temperature: 0.2, maxTokens: maxTranslationTokens }));
        // The pieces are what the screen shows; the plain texts serve the follow-ups, lessons and summaries.
        return { ...part, page: { original: piecesAsText(part.pieces, "original"), translation: piecesAsText(part.pieces, "translation"), layout: part.layout, pieces: part.pieces } };
      }));
      if (parts.length === 1) {
        const [only] = parts;
        return NextResponse.json({ title: only.title, situation: only.situation, pages: [only.page], whatToDo: only.whatToDo } satisfies TranslationResult);
      }
      // Several photos: one short text-only request writes the title and the help for all of them.
      // AI INPUT (summary): the shape of SummaryModelInput in app/contract.ts.
      const summaryInput: SummaryModelInput = {
        helpMode,
        customInstruction: modelInput.customInstruction,
        photos: parts.map((part) => ({ original: part.page.original, translation: part.page.translation, title: part.title, situation: part.situation, whatToDo: part.whatToDo })),
        learner: modelInput.learner,
        context: modelInput.context
      };
      const summary = parseSummaryResult(await createStructuredResponse(client, "summary", summaryJsonSchema, summarySystemPrompt(helpMode, languages, body.profile), summaryInput, { temperature: 0.2, maxTokens: 2000 }));
      return NextResponse.json({ ...summary, pages: parts.map((part) => part.page) } satisfies TranslationResult);
    }

    if (body.action === "followUp") {
      const question = body.question?.trim() ?? "";
      if (!question || !body.encounter) {
        return NextResponse.json({ error: "Question and encounter context are required." }, { status: 400 });
      }
      const questionRefused = await refused(question);
      if (questionRefused) return questionRefused;
      const image = body.image?.trim() ?? "";
      const badPhoto = image ? photoProblem(image, user.id) : "";
      if (badPhoto) return NextResponse.json({ error: badPhoto }, { status: 400 });
      const photoUrl = image ? await readPhoto(supabase, image) : "";
      const { languages: encounterLanguages, title, situation, whatToDo } = body.encounter;
      const pages = (Array.isArray(body.encounter.pages) ? body.encounter.pages : []).map((page) => ({ original: String(page?.original ?? ""), translation: String(page?.translation ?? "") }));
      // AI INPUT (followUp): the shape of FollowUpModelInput in app/contract.ts.
      const modelInput: FollowUpModelInput = {
        learner: learnerForModel(body.profile),
        encounter: { languages: encounterLanguages, title, situation, pages, whatToDo },
        // Only the texts: photo previews of earlier questions are not sent again.
        conversation: (Array.isArray(body.encounter.messages) ? body.encounter.messages : []).map((message) => ({ role: message.role, text: message.text })),
        question,
        photoAttached: image ? true : undefined,
        memory: await remembered(question)
      };
      const result = await createStructuredResponse(
        getClient(),
        "follow_up",
        followUpJsonSchema,
        withMemory(followUpSystemPrompt(body.profile, encounterLanguages), modelInput),
        modelInput,
        { images: photoUrl ? [photoUrl] : [], temperature: 0.3, maxTokens: 1500 }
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
        encounters: (Array.isArray(body.history) ? body.history : []).slice(0, maxHistoryEntries),
        memory: await remembered()
      };
      const result = await createStructuredResponse(
        getClient(),
        "flashcards",
        learnJsonSchema,
        withMemory(learnSystemPrompt(body.profile), modelInput),
        modelInput,
        // Higher temperature: the cards should not repeat the same wording every time.
        { temperature: 0.8, maxTokens: 2500 }
      );
      return NextResponse.json(parseLearnResult(result));
    }

    if (body.action === "lessons") {
      const wish = body.wish?.trim() ?? "";
      if (!body.profile || !isLessonTrigger(body.trigger)) {
        return NextResponse.json({ error: "A profile and a known trigger are required to prepare lessons." }, { status: 400 });
      }
      if (wish.length > maxCustomPromptLength || (body.context?.localTime?.length ?? 0) > 80) {
        return NextResponse.json({ error: "The wish is too long." }, { status: 400 });
      }
      const wishRefused = body.trigger === "request" ? await refused(wish) : null;
      if (wishRefused) return wishRefused;
      const max = Math.min(maxLessons, Math.max(1, Number(body.max) || 1));
      // The agent's plans: one lesson each, at most as many as fit.
      const plans = body.trigger === "plan" ? (Array.isArray(body.plans) ? body.plans : []).slice(0, max).map((plan) => ({
        topic: String(plan?.topic ?? "").slice(0, 80),
        focus: String(plan?.focus ?? "").slice(0, 200),
        ...(typeof plan?.encounterId === "string" && plan.encounterId ? { encounterId: plan.encounterId } : {})
      })).filter((plan) => plan.topic) : [];
      if (body.trigger === "plan" && plans.length === 0) {
        return NextResponse.json({ error: "The plan trigger needs at least one plan." }, { status: 400 });
      }
      const history = (Array.isArray(body.history) ? body.history : []).slice(0, maxHistoryEntries);
      // After a new encounter the AI may decide that it is not worth a lesson; otherwise it must suggest one.
      const minLessons = body.trigger === "encounter" ? 0 : 1;
      // Memories that fit the wish or the new encounter; on opening the app only the notebook.
      const newEncounter = body.trigger === "encounter" ? history.find((entry) => entry.id === body.newEncounterId) : undefined;
      // A new translation of something serious gets no lesson (the same check as in /api/agent).
      const encounterRefused = newEncounter ? await refused(`${newEncounter.title}: ${newEncounter.situation}\n${newEncounter.original}`) : null;
      if (encounterRefused) return encounterRefused;
      const lessonsQuery = body.trigger === "request"
        ? wish
        : body.trigger === "plan"
          ? plans.map((plan) => `${plan.topic}: ${plan.focus}`).join("\n")
          : newEncounter ? [newEncounter.title, newEncounter.situation, newEncounter.original].filter(Boolean).join("\n") : undefined;
      // AI INPUT (lessons): the shape of LessonsModelInput in app/contract.ts.
      const modelInput: LessonsModelInput = {
        learner: learnerForModel(body.profile),
        trigger: body.trigger,
        minLessons,
        maxLessons: body.trigger === "request" ? 1 : body.trigger === "plan" ? plans.length : max,
        wish: body.trigger === "request" && wish ? wish : undefined,
        newEncounterId: body.trigger === "encounter" ? String(body.newEncounterId ?? "") : undefined,
        plans: body.trigger === "plan" ? plans : undefined,
        waitingLessons: (Array.isArray(body.waiting) ? body.waiting : []).slice(0, maxLessons).map((lesson) => ({
          title: String(lesson?.title ?? ""),
          source: lesson?.source,
          phrases: (Array.isArray(lesson?.phrases) ? lesson.phrases : []).map(String)
        })),
        dismissedLessons: (Array.isArray(body.dismissed) ? body.dismissed : []).slice(0, maxDismissed).map((lesson) => ({
          title: String(lesson?.title ?? ""),
          reason: isDismissReason(lesson?.reason) ? lesson.reason : undefined,
          dismissedAt: new Date(Number(lesson?.at) || 0).toISOString()
        })),
        alreadyLearned: (Array.isArray(body.learned) ? body.learned : []).slice(0, maxCards * 4),
        encounters: history,
        context: body.context?.localTime?.trim() ? { localTime: body.context.localTime.trim() } : undefined,
        memory: await remembered(lessonsQuery)
      };
      const result = parseLessonsResult(await createStructuredResponse(
        getClient(),
        "lessons",
        lessonsJsonSchema,
        withMemory(lessonsSystemPrompt(body.profile), modelInput),
        modelInput,
        // Some variety, so a lesson asked for again is not the same one.
        { temperature: 0.7, maxTokens: 3000 }
      ));
      // Only ids of encounters that were sent count; anything else becomes "no encounter".
      const knownIds = new Set(history.map((entry) => entry.id).filter(Boolean));
      const lessons = result.lessons
        .filter((lesson) => lesson.title.trim() && lesson.phrases.length > 0)
        .slice(0, modelInput.maxLessons)
        .map((lesson) => ({ ...lesson, encounterId: knownIds.has(lesson.encounterId) ? lesson.encounterId : "" }));
      return NextResponse.json({ lessons });
    }

    if (body.action === "simulation") {
      const phrases = Array.isArray(body.lesson?.phrases) ? body.lesson.phrases : [];
      if (!body.profile || phrases.length === 0) {
        return NextResponse.json({ error: "A profile and the phrases of the lesson are required." }, { status: 400 });
      }
      const asked = isSimulationKind(body.kind) ? body.kind : undefined;
      // AI INPUT (simulation): the shape of SimulationModelInput in app/contract.ts.
      const modelInput: SimulationModelInput = {
        learner: learnerForModel(body.profile),
        lesson: { title: String(body.lesson.title ?? ""), phrases: phrases.slice(0, 12) },
        kind: asked ?? "choose",
        steps: simulationSteps,
        documentTasks: documentTaskCount,
        memory: await remembered(lessonQuery(body.lesson.title, phrases))
      };
      const write = async () => parseSimulationResult(await createStructuredResponse(
        getClient(),
        "simulation",
        simulationJsonSchema,
        withMemory(simulationSystemPrompt(body.profile), modelInput),
        modelInput,
        { temperature: 0.7, maxTokens: 5000 }
      ));
      // Written in the wrong language now and then: once more, then it stands.
      let result = await write();
      if (simulationInWrongLanguage(result, body.profile)) result = await write();
      if (result.kind === "document") {
        const document = playableDocument(result.document);
        const tasks = document ? result.tasks.flatMap((task) => playableTask(task, document)).slice(0, documentTaskCount) : [];
        if (!document || tasks.length < 2) throw new Error("The AI did not write a document that can be played.");
        return NextResponse.json({ ...result, document, tasks, steps: [], opening: undefined } satisfies SimulationResult);
      }
      const steps = result.steps.flatMap(playableStep).slice(0, simulationSteps);
      if (steps.length === 0) throw new Error("The AI did not write a conversation that can be played.");
      return NextResponse.json({ ...result, steps, document: undefined, tasks: [] } satisfies SimulationResult);
    }

    if (body.action === "warmup") {
      const phrases = Array.isArray(body.lesson?.phrases) ? body.lesson.phrases : [];
      if (!body.profile || phrases.length === 0) {
        return NextResponse.json({ error: "A profile and the phrases of the lesson are required." }, { status: 400 });
      }
      // The games that are on, in the random order the browser drew; without any, the playable ones.
      const asked = Array.from(new Set((Array.isArray(body.games) ? body.games : []).filter(isPlayableGame)));
      const offered: MiniGame[] = asked.length > 0 ? asked : [...playableGames];
      // Exactly as many games as set, when that many are on.
      const count = Math.min(offered.length, Math.max(1, Math.round(Number(body.count) || 1)));
      const chosen = offered.slice(0, count);
      const learned = (Array.isArray(body.learned) ? body.learned : []).slice(0, maxCards * 2);
      // AI INPUT (warmup): the shape of WarmupModelInput in app/contract.ts.
      const modelInput: WarmupModelInput = {
        learner: learnerForModel(body.profile),
        lesson: { title: String(body.lesson.title ?? ""), phrases: phrases.slice(0, 12) },
        reviewPhrases: learned,
        games: chosen.map((id) => ({ id, what: miniGameDescriptions[id] })),
        maxReviewPhrases,
        buildCount: buildLength,
        memory: await remembered(lessonQuery(body.lesson.title, phrases))
      };
      const result = parseWarmupResult(await createStructuredResponse(
        getClient(),
        "warmup",
        warmupJsonSchema,
        withMemory(warmupSystemPrompt(body.profile), modelInput),
        modelInput,
        { temperature: 0.6, maxTokens: 3500 }
      ));
      const written = chosen.includes("build") ? result.builds.flatMap(checkableBuild).slice(0, buildLength) : [];
      // Without exercises there is nothing to build: the next game that is on takes its place. The
      // other games need nothing from the AI.
      const games = offered.filter((game) => game !== "build" || written.length > 0).slice(0, count);
      const knownTargets = new Set(learned.map((card) => card.target));
      return NextResponse.json({
        games: games.length > 0 ? games : ["cards"],
        review: Array.from(new Set(result.review.filter((target) => knownTargets.has(target)))).slice(0, maxReviewPhrases),
        builds: games.includes("build") ? written : []
      } satisfies WarmupResult);
    }

    if (body.action === "tutor") {
      const question = body.question?.trim() ?? "";
      const task = body.task;
      if (!body.profile || !(task?.phrase || task?.goal) || !(tutorKinds as readonly string[]).includes(body.kind) || (body.kind === "question" && !question)) {
        return NextResponse.json({ error: "A profile, the task and what the helper should do are required." }, { status: 400 });
      }
      if (question.length > maxCustomPromptLength) {
        return NextResponse.json({ error: "The question is too long." }, { status: 400 });
      }
      const tutorRefused = body.kind === "question" ? await refused(question) : null;
      if (tutorRefused) return tutorRefused;
      // AI INPUT (tutor): the shape of TutorModelInput in app/contract.ts.
      const modelInput: TutorModelInput = {
        learner: learnerForModel(body.profile),
        kind: body.kind as TutorKind,
        question: body.kind === "question" ? question : undefined,
        lessonTitle: String(body.lessonTitle ?? ""),
        task: { ...task, document: typeof task.document === "string" ? task.document.slice(0, 4000) : undefined },
        conversation: (Array.isArray(body.conversation) ? body.conversation : []).slice(-maxTutorContext).map((message) => ({ role: message.role, text: String(message.text ?? "") })),
        memory: await remembered(question || task.phrase || task.goal)
      };
      // The helper's answer has the same shape as a follow-up answer: {"answer": "…"}.
      const result = await createStructuredResponse(getClient(), "tutor", followUpJsonSchema, withMemory(tutorSystemPrompt(body.profile), modelInput), modelInput, { temperature: 0.5, maxTokens: 700 });
      return NextResponse.json(parseFollowUpResult(result));
    }

    if (body.action === "pronunciation") {
      const audio = typeof body.audio === "string" ? body.audio : "";
      const text = body.line?.text?.trim() ?? "";
      if (!body.profile || !audio || !text) {
        return NextResponse.json({ error: "A recording, the line and a profile are required." }, { status: 400 });
      }
      if (audio.length > maxAudioLength || text.length > maxUtteranceLength || !/^[A-Za-z0-9+/]+=*$/.test(audio)) {
        return NextResponse.json({ error: "The recording is too long or is not a sound file." }, { status: 400 });
      }
      // AI INPUT (pronunciation): the recording, then the shape of PronunciationModelInput in app/contract.ts.
      const modelInput: PronunciationModelInput = {
        learner: learnerForModel(body.profile),
        language: String(body.language ?? "").trim().slice(0, 40) || learningLanguageOf(body.profile),
        target: { text, pronunciation: String(body.line.pronunciation ?? "").slice(0, maxUtteranceLength) },
        memory: await remembered(text)
      };
      const response = await getClient().chat.completions.create({
        model: pronunciationModel,
        modalities: ["text"],
        max_tokens: 400,
        messages: [
          { role: "system", content: withMemory(pronunciationSystemPrompt(body.profile), modelInput) },
          { role: "user", content: [{ type: "input_audio", input_audio: { data: audio, format: "wav" } }, { type: "text", text: JSON.stringify(modelInput) }] }
        ]
      });
      return NextResponse.json(parsePronunciationResult(looseJson(response.choices[0]?.message.content)));
    }

    if (body.action === "interpret") {
      const utterance = body.utterance?.trim() ?? "";
      const mine = body.languages?.mine?.trim() ?? "";
      const theirs = body.languages?.theirs?.trim() ?? "";
      if (!utterance || !body.profile || !mine || !theirs || (body.speaker !== "me" && body.speaker !== "them")) {
        return NextResponse.json({ error: "What was said, who said it, both languages and a profile are required." }, { status: 400 });
      }
      if (utterance.length > maxUtteranceLength || mine.length > 40 || theirs.length > 40) {
        return NextResponse.json({ error: "This is too long to translate at once." }, { status: 400 });
      }
      const fromMe = body.speaker === "me";
      // AI INPUT (interpret): the shape of InterpretModelInput in app/contract.ts.
      const modelInput: InterpretModelInput = {
        learner: learnerForModel(body.profile),
        speaker: body.speaker,
        spokenIn: fromMe ? mine : theirs,
        translateInto: fromMe ? theirs : mine,
        learning: theirs,
        conversation: (Array.isArray(body.conversation) ? body.conversation : []).slice(-maxDialogueContext).map((turn) => ({ speaker: turn.speaker, said: String(turn.said ?? ""), translation: String(turn.translation ?? "") })),
        utterance,
        memory: await remembered()
      };
      const result = await createStructuredResponse(
        getClient(),
        "interpretation",
        interpretJsonSchema,
        withMemory(interpretSystemPrompt(body.speaker, mine, theirs, body.profile), modelInput),
        modelInput,
        // Spoken lines are short; a low temperature keeps the interpreting faithful.
        { temperature: 0.2, maxTokens: 800 }
      );
      return NextResponse.json(parseInterpretResult(result));
    }

    return NextResponse.json({ error: "Unsupported action." }, { status: 400 });
  } catch (error) {
    const message = error instanceof Error ? error.message : "The AI request failed.";
    console.error("Companion AI request failed:", message);
    return NextResponse.json({ error: message }, { status: 500 });
  } finally {
    if (process.env.NODE_ENV !== "production") {
      console.info(`[companion] ${action} ${((Date.now() - started) / 1000).toFixed(1)}s, memory ${(memoryTime / 1000).toFixed(1)}s`);
    }
  }
}
