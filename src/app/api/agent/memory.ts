// The agent's memory of one learner: the activity queue, the notebook and the memories.
// Everything else (the agent, the context builder) reads and writes it only through MemoryStore,
// so it does not matter whether the rows live in Supabase or, for tests, in plain variables.

import type { SupabaseClient } from "@supabase/supabase-js";
import type { Activity, Memory, NewMemory } from "../../contract";

export interface MemoryStore {
  readNotebook(): Promise<string>;
  writeNotebook(text: string): Promise<void>;
  /** The day (YYYY-MM-DD) of the last daily run, or null. */
  lastDaily(): Promise<string | null>;
  markDaily(day: string): Promise<void>;

  /** The activity rows the agent has not handled yet, oldest first. */
  activity(): Promise<Activity[]>;
  /** Removes handled activity rows. */
  clearActivity(ids: number[]): Promise<void>;

  /** All memories with their embeddings, newest first. */
  memories(): Promise<Memory[]>;
  addMemory(memory: NewMemory): Promise<Memory>;
  /** Removes one memory; false when there was none with this id. */
  removeMemory(id: string): Promise<boolean>;
}

// ---------------------------------------------------------------- test store

/** Keeps everything in variables, for test scripts. Gone when the process ends. */
export function testStore(seed: { notebook?: string; activity?: Omit<Activity, "id">[]; memories?: NewMemory[] } = {}): MemoryStore {
  let notebook = seed.notebook ?? "";
  let daily: string | null = null;
  let nextActivity = 1;
  let nextMemory = 1;
  let activity: Activity[] = (seed.activity ?? []).map((item) => ({ ...item, id: nextActivity++ }));
  let memories: Memory[] = (seed.memories ?? []).map((item) => ({ ...item, id: `m${nextMemory++}`, createdAt: Date.now() }));

  return {
    readNotebook: async () => notebook,
    writeNotebook: async (text) => {
      notebook = text;
    },
    lastDaily: async () => daily,
    markDaily: async (day) => {
      daily = day;
    },
    activity: async () => activity.slice(),
    clearActivity: async (ids) => {
      activity = activity.filter((item) => ids.indexOf(item.id) < 0);
    },
    memories: async () => memories.slice().reverse(),
    addMemory: async (memory) => {
      const saved: Memory = { ...memory, id: `m${nextMemory++}`, createdAt: Date.now() };
      memories.push(saved);
      return saved;
    },
    removeMemory: async (id) => {
      const before = memories.length;
      memories = memories.filter((item) => item.id !== id);
      return memories.length < before;
    }
  };
}

// ---------------------------------------------------------------- supabase store

type ActivityRow = { id: number; kind: Activity["kind"]; text: string; created_at: string };
type MemoryRow = { id: string; kind: Memory["kind"]; text: string; embedding: number[]; source_id: string | null; created_at: string };

function fail(what: string, error: { message: string } | null) {
  if (error) throw new Error(`${what}: ${error.message}`);
}

function toMemory(row: MemoryRow): Memory {
  return {
    id: row.id,
    kind: row.kind,
    text: row.text,
    embedding: row.embedding,
    ...(row.source_id ? { sourceId: row.source_id } : {}),
    createdAt: Date.parse(row.created_at)
  };
}

/**
 * Reads and writes the signed-in user's rows. `client` must act as that user
 * (createUserClient), so row level security keeps every query to their own rows.
 */
export function supabaseStore(client: SupabaseClient, userId: string): MemoryStore {
  return {
    readNotebook: async () => {
      const { data, error } = await client.from("notebook").select("text").eq("user_id", userId).maybeSingle();
      fail("Reading the notebook", error);
      return (data as { text: string } | null)?.text ?? "";
    },
    writeNotebook: async (text) => {
      const { error } = await client.from("notebook").upsert({ user_id: userId, text, updated_at: new Date().toISOString() });
      fail("Writing the notebook", error);
    },
    lastDaily: async () => {
      const { data, error } = await client.from("notebook").select("consolidated_on").eq("user_id", userId).maybeSingle();
      fail("Reading the notebook", error);
      return (data as { consolidated_on: string | null } | null)?.consolidated_on ?? null;
    },
    markDaily: async (day) => {
      const { error } = await client.from("notebook").upsert({ user_id: userId, consolidated_on: day });
      fail("Writing the notebook", error);
    },
    activity: async () => {
      const { data, error } = await client.from("activity").select("id, kind, text, created_at").eq("user_id", userId).order("id").limit(200);
      fail("Reading the activity", error);
      return ((data ?? []) as ActivityRow[]).map((row) => ({ id: row.id, kind: row.kind, text: row.text, createdAt: Date.parse(row.created_at) }));
    },
    clearActivity: async (ids) => {
      if (ids.length === 0) return;
      const { error } = await client.from("activity").delete().eq("user_id", userId).in("id", ids);
      fail("Clearing the activity", error);
    },
    memories: async () => {
      const { data, error } = await client
        .from("memories")
        .select("id, kind, text, embedding, source_id, created_at")
        .eq("user_id", userId)
        .order("created_at", { ascending: false });
      fail("Reading the memories", error);
      return ((data ?? []) as MemoryRow[]).map(toMemory);
    },
    addMemory: async (memory) => {
      const { data, error } = await client
        .from("memories")
        .insert({ user_id: userId, kind: memory.kind, text: memory.text, embedding: memory.embedding, source_id: memory.sourceId ?? null })
        .select("id, kind, text, embedding, source_id, created_at")
        .single();
      fail("Saving a memory", error);
      return toMemory(data as MemoryRow);
    },
    removeMemory: async (id) => {
      const { data, error } = await client.from("memories").delete().eq("user_id", userId).eq("id", id).select("id");
      fail("Removing a memory", error);
      return (data ?? []).length > 0;
    }
  };
}
