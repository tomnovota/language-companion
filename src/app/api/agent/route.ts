// POST /api/agent: one run of the Learn agent for the signed-in learner (app/api/agent/agent.ts).
// The browser calls it after a lesson, after a new translation and when the app opens; the agent
// updates the notebook and the memories and may plan lessons, which the "lessons" action then
// writes. The daily run happens once per day only; every run counts toward a daily limit.

import { NextResponse } from "next/server";
import { agentTriggerKinds, maxAgentRunsPerDay, maxAgentTriggerLength, maxLessons, type AgentRequest, type AgentResponse, type AgentTrigger } from "../../contract";
import { translateForRequest } from "../../i18n/server";
import { createUserClient } from "../../supabaseServer";
import { getClient } from "../openai";
import { moderate } from "../moderation";
import { runAgent } from "./agent";
import { supabaseStore } from "./memory";

export const maxDuration = 60;

const dev = process.env.NODE_ENV !== "production";

function triggerOf(value: unknown): AgentTrigger | null {
  const trigger = value as Partial<AgentTrigger> | null;
  if (!trigger || !(agentTriggerKinds as readonly string[]).includes(String(trigger.kind))) return null;
  const text = typeof trigger.text === "string" ? trigger.text.trim().slice(0, maxAgentTriggerLength) : "";
  const encounterId = typeof trigger.encounterId === "string" && trigger.encounterId.length <= 100 ? trigger.encounterId : undefined;
  return { kind: trigger.kind as AgentTrigger["kind"], text, ...(encounterId ? { encounterId } : {}) };
}

export async function POST(request: Request) {
  const started = Date.now();
  try {
    const supabase = createUserClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return NextResponse.json({ error: translateForRequest("errors.sessionExpired") }, { status: 401 });

    const body = await request.json() as AgentRequest;
    const trigger = triggerOf(body.trigger);
    const today = typeof body.today === "string" && /^\d{4}-\d{2}-\d{2}$/.test(body.today) ? body.today : "";
    if (!trigger || !body.profile || !today) {
      return NextResponse.json({ error: "A known trigger, a profile and today's date are required." }, { status: 400 });
    }
    const lessonSlots = Math.min(maxLessons, Math.max(0, Math.round(Number(body.lessonSlots) || 0)));
    const store = supabaseStore(supabase, user.id);

    // The daily run tidies the memory once a day; any later app open that day does nothing.
    if (trigger.kind === "daily" && (await store.lastDaily()) === today) {
      return NextResponse.json({ summary: "The daily run was done already today.", lessons: [], finished: true, skipped: true } satisfies AgentResponse);
    }

    // A translation of something serious (a threat, self-harm) is still shown and kept in the
    // history, but it is not remembered and no lesson is planned from it. Only the categories are logged.
    if (trigger.kind === "encounter") {
      const flagged = await moderate(getClient(), trigger.text);
      if (flagged.length > 0) {
        console.warn(`Moderation kept a translation away from the agent: ${flagged.join(", ")}`);
        return NextResponse.json({ summary: "Moderation kept this translation out of the memory.", lessons: [], finished: true, skipped: true } satisfies AgentResponse);
      }
    }

    // Remembering a translation runs no model (see runAgent), so it does not count as a run.
    const { data: runsToday, error: countError } = trigger.kind === "encounter" ? { data: 0, error: null } : await supabase.rpc("count_agent_run");
    if (countError) throw new Error(`Could not check the agent limit: ${countError.message}`);
    if (Number(runsToday) > maxAgentRunsPerDay) {
      return NextResponse.json({ error: "The agent has run often enough today." }, { status: 429 });
    }

    const result = await runAgent({ store, trigger, profile: body.profile, lessonSlots });
    if (trigger.kind === "daily" && result.finished) await store.markDaily(today);

    if (dev) {
      console.info(`[agent] ${trigger.kind} ${((Date.now() - started) / 1000).toFixed(1)}s, ${result.trace.length} steps: ${result.summary}`);
      result.trace.forEach((step, index) => console.info(`  ${index + 1}. ${step.tool}${step.error ? " [error]" : ""} ${JSON.stringify(step.args).slice(0, 200)}`));
    }
    const { trace, ...rest } = result;
    return NextResponse.json({ ...rest, ...(dev ? { trace } : {}) } satisfies AgentResponse);
  } catch (error) {
    const message = error instanceof Error ? error.message : "The agent run failed.";
    console.error("Agent run failed:", message);
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
