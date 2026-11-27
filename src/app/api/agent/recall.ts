// Finding memories by meaning (the retrieval part of RAG). Every memory is saved with an
// embedding: a list of numbers that stands for what the text means. To find the memories that fit
// a task, the task gets an embedding too and the closest memories win. A learner has only tens of
// memories, so they are compared here on the server; the database needs no vector extension.

import type OpenAI from "openai";
import { memoryMaxLength, type Memory, type MemoryKind } from "../../contract";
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

/** Saves a memory with its embedding. Throws when the text is empty or too long. */
export async function remember(
  store: MemoryStore,
  memory: { kind: MemoryKind; text: string; sourceId?: string },
  client?: OpenAI
): Promise<Memory> {
  const text = memory.text.trim();
  if (!text) throw new Error("The memory is empty.");
  if (text.length > memoryMaxLength) throw new Error(`The memory has ${text.length} characters; at most ${memoryMaxLength}.`);
  const [embedding] = await embed([text], client);
  return store.addMemory({ kind: memory.kind, text, embedding, ...(memory.sourceId ? { sourceId: memory.sourceId } : {}) });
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
