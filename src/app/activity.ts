// The activity log: short plain facts about what the learner does in the app ("Build: 3/4 right;
// wrong: 多少錢"), written to the activity table for the agent (app/api/agent). One fact per finished
// game, conversation or action, not per tap. Writing never blocks or breaks the app: a fact that
// cannot be saved is only reported in the console.

import { activityMaxLength, type ActivityKind } from "./contract";
import { getSupabase } from "./supabaseClient";

// Writes still on their way, so the agent can wait for them (activitySettled).
const pending = new Set<Promise<void>>();

/** Resolves when every activity line logged so far is saved (or failed). */
export async function activitySettled() {
  await Promise.all(Array.from(pending));
}

export function logActivity(kind: ActivityKind, text: string) {
  const line = text.replace(/\s+/g, " ").trim().slice(0, activityMaxLength);
  if (!line) return;
  if (process.env.NODE_ENV !== "production") console.info(`[activity] ${kind}: ${line}`);
  const write = (async () => {
    try {
      const supabase = getSupabase();
      const { data } = await supabase.auth.getSession();
      const userId = data.session?.user.id;
      if (!userId) return;
      const { error } = await supabase.from("activity").insert({ user_id: userId, kind, text: line });
      if (error) console.warn("Activity not saved:", error.message);
    } catch (problem) {
      console.warn("Activity not saved:", problem instanceof Error ? problem.message : problem);
    }
  })();
  pending.add(write);
  void write.finally(() => pending.delete(write));
}

/** A text in quotes, shortened, for an activity line. */
export function quoted(text: string, max = 80) {
  const plain = text.replace(/\s+/g, " ").trim();
  return `"${plain.length > max ? `${plain.slice(0, max - 1)}…` : plain}"`;
}
