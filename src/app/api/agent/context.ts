// The context builder: what the app remembers about the learner, added to every AI request. It is
// the agent's notebook and, when the request says what it is about, the memories that fit it best.
// Memory only helps: when anything here fails, the request goes on without it.

import type OpenAI from "openai";
import type { MemoryInput } from "../../contract";
import type { MemoryStore } from "./memory";
import { recall } from "./recall";

/** Memories added to one request. */
const memoriesPerRequest = 3;

/**
 * The notebook and, for a `query`, up to three fitting memories. Undefined when the app knows
 * nothing yet, so the request stays exactly as it was without memory.
 */
export async function memoryFor(store: MemoryStore, query?: string, client?: OpenAI): Promise<MemoryInput | undefined> {
  try {
    const [notebook, memories] = await Promise.all([
      store.readNotebook(),
      query?.trim() ? recall(store, query.slice(0, 1000), { k: memoriesPerRequest, client }) : Promise.resolve([])
    ]);
    if (!notebook.trim() && memories.length === 0) return undefined;
    return { notebook: notebook.trim(), memories: memories.map((memory) => memory.text) };
  } catch (error) {
    console.warn("Memory left out of the request:", error instanceof Error ? error.message : error);
    return undefined;
  }
}
