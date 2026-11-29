// What the app remembers about the learner (the notebook and the memories of the agent, see
// app/api/agent), read and changed from the Profile screen. The browser talks to Supabase
// directly: row level security lets every user see and change only their own rows. The
// embeddings stay in the database; the screen needs only the texts.

import type { MemoryKind } from "./contract";
import { getSupabase } from "./supabaseClient";

export type ShownMemory = { id: string; kind: MemoryKind; text: string; createdAt: number };

async function signedIn() {
  const supabase = getSupabase();
  const { data } = await supabase.auth.getSession();
  const userId = data.session?.user.id;
  if (!userId) throw new Error("Not signed in.");
  return { supabase, userId };
}

function fail(error: { message: string } | null) {
  if (error) throw new Error(error.message);
}

/** The notebook (Markdown, see parseNotebook) and the memories, newest first. */
export async function loadAgentMemory(): Promise<{ notebook: string; memories: ShownMemory[] }> {
  const { supabase, userId } = await signedIn();
  const [notebook, memories] = await Promise.all([
    supabase.from("notebook").select("text").eq("user_id", userId).maybeSingle(),
    supabase.from("memories").select("id, kind, text, created_at").eq("user_id", userId).order("created_at", { ascending: false })
  ]);
  fail(notebook.error);
  fail(memories.error);
  return {
    notebook: (notebook.data as { text: string } | null)?.text ?? "",
    memories: ((memories.data ?? []) as { id: string; kind: MemoryKind; text: string; created_at: string }[])
      .map((row) => ({ id: row.id, kind: row.kind, text: row.text, createdAt: Date.parse(row.created_at) }))
  };
}

export async function saveNotebook(text: string) {
  const { supabase, userId } = await signedIn();
  const { error } = await supabase.from("notebook").upsert({ user_id: userId, text, updated_at: new Date().toISOString() });
  fail(error);
}

/**
 * Deletes the memory of a saved translation (kind "encounter") when the translation itself is
 * deleted. The agent's notes about the learner stay, even when they came from that translation.
 */
export async function forgetEncounter(encounterId: string) {
  const { supabase, userId } = await signedIn();
  const { error } = await supabase.from("memories").delete().eq("user_id", userId).eq("kind", "encounter").eq("source_id", encounterId);
  fail(error);
}

/** Deletes one memory, or all of them without an id. */
export async function forgetMemories(id?: string) {
  const { supabase, userId } = await signedIn();
  const query = supabase.from("memories").delete().eq("user_id", userId);
  const { error } = await (id ? query.eq("id", id) : query);
  fail(error);
}
