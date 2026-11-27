// The agent's tools: what the model may call, with a strict JSON schema each, and what the server
// does for each call. A tool that cannot do what was asked throws a ToolError; the agent gets the
// message as the tool result and can try again (the repair loop). The agent can do nothing that is
// not a tool here: it cannot touch translations, cards or the account.

import type OpenAI from "openai";
import type { ChatCompletionTool } from "openai/resources/chat/completions";
import { formatNotebook, memoryKinds, notebookMaxLength, notebookSections, parseNotebook, type LessonPlan, type MemoryKind, type NotebookSection } from "../../contract";
import type { MemoryStore } from "./memory";
import { recall, remember } from "./recall";

export class ToolError extends Error {}

export type ToolContext = {
  store: MemoryStore;
  client: OpenAI;
  /** Lessons planned in this run so far. */
  lessons: LessonPlan[];
  /** How many lessons fit into the learner's deck now. */
  lessonSlots: number;
  /** Encounter ids the agent may refer to: the trigger's and those of memories it has seen. */
  encounters: Set<string>;
  /** Set by finish. */
  summary?: string;
};

type Args = Record<string, unknown>;

type Tool = {
  description: string;
  properties: Record<string, unknown>;
  run: (args: Args, context: ToolContext) => Promise<string>;
};

const text = (description: string) => ({ type: "string", description });
const nullable = (schema: Record<string, unknown>) => ({ anyOf: [schema, { type: "null" }] });

/** A trimmed string argument; too long or (unless allowed) empty is a ToolError. */
function field(args: Args, name: string, max: number, allowEmpty = false): string {
  const value = typeof args[name] === "string" ? (args[name] as string).trim() : "";
  if (!value && !allowEmpty) throw new ToolError(`${name} is empty.`);
  if (value.length > max) throw new ToolError(`${name} has ${value.length} characters; at most ${max}. Make it shorter.`);
  return value;
}

/** An encounter id the agent has really seen, or undefined for null. */
function encounterId(args: Args, name: string, context: ToolContext): string | undefined {
  const id = args[name];
  if (id === null || id === undefined || id === "") return undefined;
  if (typeof id !== "string" || !context.encounters.has(id)) {
    throw new ToolError(`${name} "${String(id)}" is not a known encounter. Use the trigger's encounterId or a sourceId from search_memory, or null.`);
  }
  return id;
}

const tools: Record<string, Tool> = {
  think: {
    description: "Write down your reasoning before you decide. Nothing changes; the thought is kept in the trace.",
    properties: { thought: text("What you see in the facts and what you will do, in a few sentences.") },
    run: async (args) => {
      field(args, "thought", 1000);
      return "ok";
    }
  },

  edit_notebook: {
    description: "Replace one whole section of the notebook with new text. An empty text removes the section. The whole notebook must stay short.",
    properties: {
      section: { type: "string", enum: notebookSections, description: "who: life, situation, plans; skills: what goes well and what keeps going wrong; plan: what to practise next." },
      text: text("The complete new section: short Markdown lines, no heading.")
    },
    run: async (args, { store }) => {
      const section = args.section as NotebookSection;
      const notebook = parseNotebook(await store.readNotebook());
      notebook[section] = field(args, "text", notebookMaxLength, true);
      const updated = formatNotebook(notebook);
      if (updated.length > notebookMaxLength) {
        throw new ToolError(`The notebook would have ${updated.length} characters; at most ${notebookMaxLength}. Shorten this or another section first.`);
      }
      await store.writeNotebook(updated);
      return JSON.stringify({ saved: true, notebookLength: updated.length });
    }
  },

  remember: {
    description: "Save one specific thing worth knowing later (a memory). Search first, so the same thing is not saved twice.",
    properties: {
      kind: { type: "string", enum: memoryKinds, description: "note: something about the learner; encounter: a translation they made; lesson: how a lesson went." },
      text: text("One fact with date and place, e.g. \"2026-11-27, noodle shop: mixed up the tone of 少\"."),
      sourceId: nullable({ type: "string", description: "The encounter this is about, or null." })
    },
    run: async (args, context) => {
      const sourceId = encounterId(args, "sourceId", context);
      try {
        const saved = await remember(context.store, { kind: args.kind as MemoryKind, text: field(args, "text", 500), sourceId }, { client: context.client, unique: true });
        return JSON.stringify({ saved: true, id: saved.id });
      } catch (error) {
        if (error instanceof ToolError) throw error;
        throw new ToolError(error instanceof Error ? error.message : "The memory could not be saved.");
      }
    }
  },

  search_memory: {
    description: "Find the memories closest in meaning to a query (at most 5).",
    properties: {
      query: text("What you look for, e.g. \"mistakes with tones\"."),
      kind: nullable({ type: "string", enum: memoryKinds, description: "Only memories of this kind, or null for all." })
    },
    run: async (args, context) => {
      const kinds = typeof args.kind === "string" ? [args.kind as MemoryKind] : undefined;
      const found = await recall(context.store, field(args, "query", 200), { k: 5, kinds, client: context.client });
      found.forEach((memory) => memory.sourceId && context.encounters.add(memory.sourceId));
      return JSON.stringify(
        found.map((memory) => ({
          id: memory.id,
          kind: memory.kind,
          text: memory.text,
          sourceId: memory.sourceId ?? null,
          date: new Date(memory.createdAt).toISOString().slice(0, 10),
          similarity: Math.round(memory.similarity * 100) / 100
        }))
      );
    }
  },

  forget: {
    description: "Remove a memory that is wrong, outdated or no longer useful.",
    properties: { id: text("The id from search_memory.") },
    run: async (args, { store }) => {
      const id = field(args, "id", 100);
      if (!(await store.removeMemory(id))) throw new ToolError(`There is no memory with id "${id}". Use an id from search_memory.`);
      return JSON.stringify({ removed: true });
    }
  },

  create_lesson: {
    description: "Plan a lesson for the learner's deck. The app writes the lesson itself from this plan.",
    properties: {
      topic: text("The situation, short, e.g. \"Paying at a night market\"."),
      focus: text("What the lesson should train, e.g. \"third tone in prices: 少, 五, 九\"."),
      why: text("One sentence to the learner in their native language: why this lesson now."),
      encounterId: nullable({ type: "string", description: "The encounter the lesson builds on, or null." })
    },
    run: async (args, context) => {
      if (context.lessons.length >= context.lessonSlots) {
        throw new ToolError(`No room for another lesson (${context.lessonSlots} at most now). Finish or do something else.`);
      }
      const plan: LessonPlan = {
        topic: field(args, "topic", 80),
        focus: field(args, "focus", 200),
        why: field(args, "why", 200)
      };
      const id = encounterId(args, "encounterId", context);
      if (id) plan.encounterId = id;
      context.lessons.push(plan);
      return JSON.stringify({ planned: true, lessonsLeft: context.lessonSlots - context.lessons.length });
    }
  },

  finish: {
    description: "End the run. Call it when there is nothing more worth doing.",
    properties: { summary: text("One sentence in English for the developers: what you did and why.") },
    run: async (args, context) => {
      context.summary = field(args, "summary", 300);
      return "done";
    }
  }
};

export const finishTool = "finish";

/** The tools in the form the chat completions API takes them, all strict. */
export const toolDefinitions: ChatCompletionTool[] = Object.entries(tools).map(([name, tool]) => ({
  type: "function",
  function: {
    name,
    description: tool.description,
    strict: true,
    parameters: { type: "object", properties: tool.properties, required: Object.keys(tool.properties), additionalProperties: false }
  }
}));

/** Runs one tool call. Mistakes come back as `error`, so the agent can correct them. */
export async function runTool(name: string, rawArgs: string, context: ToolContext): Promise<{ args: Args; result: string; error?: boolean }> {
  let args: Args = {};
  try {
    args = JSON.parse(rawArgs || "{}");
  } catch {
    return { args, result: JSON.stringify({ error: "The arguments are not valid JSON." }), error: true };
  }
  const tool = tools[name];
  if (!tool) return { args, result: JSON.stringify({ error: `There is no tool "${name}".` }), error: true };
  try {
    return { args, result: await tool.run(args, context) };
  } catch (error) {
    if (error instanceof ToolError) return { args, result: JSON.stringify({ error: error.message }), error: true };
    throw error;
  }
}
