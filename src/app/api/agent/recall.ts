// Finding memories by meaning (the retrieval part of RAG). Every memory is saved with an
// embedding: a list of numbers that stands for what the text means. To find the memories that fit
// a task, the task gets an embedding too and the closest memories win. A learner keeps at most
// maxMemories, so they are compared here on the server; the database needs no vector extension.

import type OpenAI from "openai";
import { maxMemories, memoryMaxLength, type Memory, type MemoryKind } from "../../contract";
import { getClient } from "../openai";
import type { MemoryStore } from "./memory";

const embeddingModel = "text-embedding-3-small";
/** Shorter than the model's 1536 numbers: almost as good, a third of the space. */
export const embeddingSize = 512;
/** Memories less similar than this to the task are left out rather than sent as noise. */
const minSimilarity = 0.3;

/** One embedding per text, in one request. */
export async function embed(texts: string[], client: OpenAI = getClient()): Promise<number[][]> {
  if (texts.length === 0) return [];
  const response = await client.embeddings.create({ model: embeddingModel, input: texts, dimensions: embeddingSize });
  return response.data.sort((a, b) => a.index - b.index).map((item) => item.embedding);
}

/** Cosine similarity: 1 for the same meaning, around 0 for unrelated texts. */
export function similarity(a: number[], b: number[]): number {
  if (a.length !== b.length || a.length === 0) return 0;
  let dot = 0;
  let lengthA = 0;
  let lengthB = 0;
  for (let i = 0; i < a.length; i++) {
    dot += a[i] * b[i];
    lengthA += a[i] * a[i];
    lengthB += b[i] * b[i];
  }
  return lengthA && lengthB ? dot / Math.sqrt(lengthA * lengthB) : 0;
}

/** Above this similarity two memories say the same thing. */
const duplicateSimilarity = 0.9;

/**
 * Saves a memory with its embedding. Throws when the text is empty or too long, and with
 * `unique` also when an almost identical memory exists.
 */
export async function remember(
  store: MemoryStore,
  memory: { kind: MemoryKind; text: string; sourceId?: string },
  options: { client?: OpenAI; unique?: boolean } = {}
): Promise<Memory> {
  const text = memory.text.trim();
  if (!text) throw new Error("The memory is empty.");
  if (text.length > memoryMaxLength) throw new Error(`The memory has ${text.length} characters; at most ${memoryMaxLength}. Make it shorter.`);
  const [embedding] = await embed([text], options.client);
  if (options.unique) {
    const twin = (await store.memories()).find((item) => similarity(item.embedding, embedding) >= duplicateSimilarity);
    if (twin) throw new Error(`An almost identical memory exists (id ${twin.id}): "${twin.text}". Keep it, or forget it and save a better one.`);
  }
  const saved = await store.addMemory({ kind: memory.kind, text, embedding, ...(memory.sourceId ? { sourceId: memory.sourceId } : {}) });
  await pruneMemories(store);
  return saved;
}

// What goes first when there are too many memories: saved translations (the history keeps them
// anyway), then lesson results, and the agent's own notes about the learner last.
const pruneOrder: MemoryKind[] = ["encounter", "lesson", "note"];

/**
 * Keeps at most `max` memories: removes the oldest ones of the kind that matters least. Returns
 * how many were removed.
 */
export async function pruneMemories(store: MemoryStore, max = maxMemories): Promise<number> {
  const all = await store.memories(); // newest first
  let extra = all.length - max;
  if (extra <= 0) return 0;
  const doomed: string[] = [];
  for (const kind of pruneOrder) {
    const oldestFirst = all.filter((memory) => memory.kind === kind).reverse();
    for (const memory of oldestFirst) {
      if (extra === 0) break;
      doomed.push(memory.id);
      extra--;
    }
  }
  for (const id of doomed) await store.removeMemory(id);
  return doomed.length;
}

export type Recalled = Memory & { similarity: number };

/** The k memories closest in meaning to `query`, most similar first. */
export async function recall(
  store: MemoryStore,
  query: string,
  options: { k?: number; kinds?: MemoryKind[]; client?: OpenAI } = {}
): Promise<Recalled[]> {
  const { k = 3, kinds, client } = options;
  const memories = (await store.memories()).filter((memory) => !kinds || kinds.indexOf(memory.kind) >= 0);
  if (memories.length === 0 || !query.trim()) return [];
  const [target] = await embed([query.trim()], client);
  return memories
    .map((memory) => ({ ...memory, similarity: similarity(target, memory.embedding) }))
    .filter((memory) => memory.similarity >= minSimilarity)
    .sort((a, b) => b.similarity - a.similarity)
    .slice(0, k);
}
