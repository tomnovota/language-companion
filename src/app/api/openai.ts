// The OpenAI client and the one place every chat request of the app goes through: which model each
// task uses, the parameters that model accepts, a timeout below the route's time limit, refusals
// and cut-off answers, and one log line per call with its tokens and time. The key stays on the server.

import OpenAI from "openai";
import type { ChatCompletionCreateParamsNonStreaming, ChatCompletionCreateParamsStreaming, ChatCompletionMessageParam, ChatCompletionTool, ChatCompletionToolChoiceOption } from "openai/resources/chat/completions";
import type { CompletionUsage } from "openai/resources/completions";

export function getClient() {
  if (!process.env.OPENAI_API_KEY) {
    throw new Error("OPENAI_API_KEY is not configured. Add it to milestone2/dev/.env.local (locally) or to the Vercel environment variables.");
  }
  // One retry for a dropped connection or an overloaded API; the timeout leaves the route time to answer.
  return new OpenAI({ apiKey: process.env.OPENAI_API_KEY, timeout: 55_000, maxRetries: 1 });
}

// ---------------------------------------------------------------- models

/** Every kind of AI call of the app; each has its own model. */
export type AiTask = "translate" | "summary" | "followUp" | "learn" | "lessons" | "warmup" | "simulation" | "tutor" | "interpret" | "pronunciation" | "speech" | "agent";

/**
 * The model of each task. An environment variable AI_MODEL_<TASK> (e.g. AI_MODEL_TRANSLATE,
 * AI_MODEL_FOLLOWUP) overrides one, so a model can be tried without a code change.
 */
// GPT-5.4 mini where quality matters most: reading photos (small Chinese print), writing lessons
// and simulations, and the agent's tool calls. GPT-5.4 nano where the learner waits for a short
// answer: interpreting a spoken line and the helper's hints. Both run without reasoning by default
// (reasoning effort "none"), which keeps them fast.
const defaultModels: Record<AiTask, string> = {
  translate: "gpt-5.4-mini",
  summary: "gpt-5.4-mini",
  followUp: "gpt-5.4-mini",
  learn: "gpt-5.4-mini",
  lessons: "gpt-5.4-mini",
  warmup: "gpt-5.4-mini",
  simulation: "gpt-5.4-mini",
  tutor: "gpt-5.4-nano",
  interpret: "gpt-5.4-nano",
  // Listens to a spoken try. gpt-audio-1.5 judged our test recordings better than gpt-audio-mini.
  pronunciation: "gpt-audio-1.5",
  // Reads Conversate lines aloud with a natural voice.
  speech: "gpt-4o-mini-tts",
  agent: "gpt-5.4-mini"
};

export function modelFor(task: AiTask) {
  return process.env[`AI_MODEL_${task.toUpperCase()}`]?.trim() || defaultModels[task];
}

/** Reasoning models (gpt-5…, o…) take no temperature; they get a reasoning effort instead. */
function isReasoningModel(model: string) {
  return /^(gpt-5|o\d)/.test(model);
}

/**
 * The sampling settings a model accepts. A reasoning model gets AI_REASONING_EFFORT when set (for
 * example "none" or "low"); without it, the model's own default.
 */
function sampling(model: string, temperature: number | undefined, maxTokens: number) {
  if (isReasoningModel(model)) {
    const effort = process.env.AI_REASONING_EFFORT?.trim();
    // The installed SDK does not know every effort value yet; the API takes it as sent.
    return { max_completion_tokens: maxTokens, ...(effort ? { reasoning_effort: effort as "low" } : {}) };
  }
  return { max_completion_tokens: maxTokens, ...(temperature !== undefined ? { temperature } : {}) };
}

// ---------------------------------------------------------------- usage log

/**
 * One line per call in the server log (Vercel logs in production), to see what each feature
 * costs and how long it takes: task, model, input tokens (and how many came from the prompt
 * cache), output tokens and seconds.
 */
export function logUsage(task: AiTask, model: string, usage: CompletionUsage | undefined | null, started: number) {
  const cached = usage?.prompt_tokens_details?.cached_tokens ?? 0;
  console.info(`[ai] ${JSON.stringify({ task, model, in: usage?.prompt_tokens ?? 0, cached, out: usage?.completion_tokens ?? 0, s: Number(((Date.now() - started) / 1000).toFixed(1)) })}`);
}

// ---------------------------------------------------------------- calls

export type AiCall = {
  task: AiTask;
  system: string;
  /** The input, sent as JSON. */
  user: unknown;
  /** Photos (data URLs or https links), attached in order after the input. */
  images?: string[];
  /** Low for translating, higher where wording should vary. Left out for reasoning models. */
  temperature?: number;
  maxTokens: number;
};

function messagesOf(call: AiCall): ChatCompletionMessageParam[] {
  const images = call.images ?? [];
  return [
    { role: "system", content: call.system },
    // "high" detail makes the model read a photo at full resolution, which small menu text needs.
    images.length > 0
      ? { role: "user", content: [{ type: "text", text: JSON.stringify(call.user) }, ...images.map((url) => ({ type: "image_url" as const, image_url: { url, detail: "high" as const } }))] }
      : { role: "user", content: JSON.stringify(call.user) }
  ];
}

/** Turns a refusal or an answer cut off at the token limit into an error the learner can read. */
function checkFinish(finishReason: string | null | undefined, refusal: string | null | undefined) {
  if (refusal) throw new Error(`The AI declined this request: ${refusal}`);
  if (finishReason === "length") {
    throw new Error("The answer was too long and got cut off. Try a photo with less text, or photograph the page in parts.");
  }
  if (finishReason === "content_filter") throw new Error("The AI declined this request.");
}

/** A request whose answer must match a strict JSON schema; returns the parsed (still unchecked) JSON. */
export async function structuredCall(call: AiCall & { name: string; schema: object }, client = getClient()): Promise<unknown> {
  const model = modelFor(call.task);
  const started = Date.now();
  const response = await client.chat.completions.create({
    model,
    ...sampling(model, call.temperature, call.maxTokens),
    messages: messagesOf(call),
    response_format: { type: "json_schema", json_schema: { name: call.name, strict: true, schema: call.schema as Record<string, unknown> } }
  } as ChatCompletionCreateParamsNonStreaming);
  logUsage(call.task, model, response.usage, started);
  const choice = response.choices[0];
  checkFinish(choice?.finish_reason, choice?.message.refusal);
  const content = choice?.message.content;
  if (!content) throw new Error("The AI returned an empty response.");
  return JSON.parse(content) as unknown;
}

/**
 * A streamed request: yields the text of the answer as it is written. With a schema the text is
 * JSON in the making (see stream.ts for reading pieces out of it); without one it is plain text.
 */
export async function* streamCall(call: AiCall & { name?: string; schema?: object }, client = getClient()): AsyncGenerator<string> {
  const model = modelFor(call.task);
  const started = Date.now();
  const params = {
    model,
    ...sampling(model, call.temperature, call.maxTokens),
    messages: messagesOf(call),
    ...(call.schema ? { response_format: { type: "json_schema", json_schema: { name: call.name ?? "answer", strict: true, schema: call.schema as Record<string, unknown> } } } : {})
  };
  let stream;
  try {
    stream = await client.chat.completions.create({ ...params, stream: true, stream_options: { include_usage: true } } as ChatCompletionCreateParamsStreaming, { timeout: 110_000 });
  } catch (error) {
    // OpenAI lets only verified organizations stream some models. Until the organization is
    // verified, the answer comes in one piece: slower to appear, but it works.
    if (!/verif/i.test(error instanceof Error ? error.message : "")) throw error;
    console.warn(`[ai] ${model} may not stream for this organization (verify it on platform.openai.com); answering without streaming.`);
    const response = await client.chat.completions.create(params as ChatCompletionCreateParamsNonStreaming, { timeout: 110_000 });
    logUsage(call.task, model, response.usage, started);
    const choice = response.choices[0];
    checkFinish(choice?.finish_reason, choice?.message.refusal);
    if (choice?.message.content) yield choice.message.content;
    return;
  }
  let usage: CompletionUsage | undefined;
  let finishReason: string | null | undefined;
  let refusal = "";
  for await (const chunk of stream) {
    if (chunk.usage) usage = chunk.usage;
    const choice = chunk.choices[0];
    if (!choice) continue;
    if (choice.finish_reason) finishReason = choice.finish_reason;
    if (choice.delta.refusal) refusal += choice.delta.refusal;
    if (choice.delta.content) yield choice.delta.content;
  }
  logUsage(call.task, model, usage, started);
  checkFinish(finishReason, refusal);
}

/** One step of a tool-calling loop (the Learn agent). */
export async function toolStep(options: { task: AiTask; messages: ChatCompletionMessageParam[]; tools: ChatCompletionTool[]; toolChoice: ChatCompletionToolChoiceOption; temperature: number; maxTokens: number }, client = getClient()) {
  const model = modelFor(options.task);
  const started = Date.now();
  const response = await client.chat.completions.create({
    model,
    ...sampling(model, options.temperature, options.maxTokens),
    messages: options.messages,
    tools: options.tools,
    tool_choice: options.toolChoice,
    parallel_tool_calls: false
  } as ChatCompletionCreateParamsNonStreaming);
  logUsage(options.task, model, response.usage, started);
  return response;
}

/** A request with a recording (the pronunciation check); the audio model cannot be held to a schema. */
export async function audioCall(options: { system: string; audio: string; user: unknown; maxTokens: number }, client = getClient()) {
  const model = modelFor("pronunciation");
  const started = Date.now();
  const response = await client.chat.completions.create({
    model,
    modalities: ["text"],
    max_tokens: options.maxTokens,
    messages: [
      { role: "system", content: options.system },
      { role: "user", content: [{ type: "input_audio", input_audio: { data: options.audio, format: "wav" } }, { type: "text", text: JSON.stringify(options.user) }] }
    ]
  });
  logUsage("pronunciation", model, response.usage, started);
  return response.choices[0]?.message.content;
}

/**
 * A line read aloud (text to speech) as MP3. The voice is told the language, so a short line is
 * not read with the wrong accent, and to speak a little slowly and clearly for a learner.
 */
export async function speechCall(text: string, language: string, client = getClient()) {
  const model = modelFor("speech");
  const started = Date.now();
  const response = await client.audio.speech.create({
    model,
    voice: "coral",
    input: text,
    response_format: "mp3",
    // Not in the installed SDK's types yet; the API takes it for gpt-4o-mini-tts.
    ...({ instructions: `Speak natural ${language}, as a friendly local would, a little slower and clearer than usual.` } as object)
  } as unknown as Parameters<typeof client.audio.speech.create>[0]);
  const audio = await response.arrayBuffer();
  console.info(`[ai] ${JSON.stringify({ task: "speech", model, chars: text.length, s: Number(((Date.now() - started) / 1000).toFixed(1)) })}`);
  return audio;
}
