// The one way the browser talks to the AI: POST /api/companion with a CompanionRequest.

import type { AgentRequest, AgentResponse, CompanionRequest } from "./contract";
import { translateNow } from "./preferences";

export async function requestAI<T>(body: CompanionRequest): Promise<T> {
  const response = await fetch("/api/companion", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body)
  });
  const result = await response.json() as T & { error?: string };
  if (!response.ok) throw new Error(result.error ?? translateNow("errors.aiFailed"));
  return result;
}

/**
 * A request whose answer streams as JSON lines (translate, followUp): each event goes to `onEvent`
 * as it arrives. An error event, or an error before the stream starts, rejects the promise.
 */
export async function streamAI<Event extends { type: string }>(body: CompanionRequest, onEvent: (event: Event) => void): Promise<void> {
  const response = await fetch("/api/companion", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body)
  });
  if (!response.ok || !response.body) {
    const result = await response.json().catch(() => ({})) as { error?: string };
    throw new Error(result.error ?? translateNow("errors.aiFailed"));
  }
  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let buffer = "";
  for (;;) {
    const { done, value } = await reader.read();
    buffer += decoder.decode(value, { stream: !done });
    let end: number;
    while ((end = buffer.indexOf("\n")) >= 0) {
      const line = buffer.slice(0, end).trim();
      buffer = buffer.slice(end + 1);
      if (!line) continue;
      const event = JSON.parse(line) as Event & { error?: string };
      if (event.type === "error") throw new Error(event.error || translateNow("errors.aiFailed"));
      onEvent(event);
    }
    if (done) break;
  }
}

/** One run of the Learn agent: POST /api/agent (app/api/agent/route.ts). */
export async function requestAgent(body: AgentRequest): Promise<AgentResponse> {
  const response = await fetch("/api/agent", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body)
  });
  const result = await response.json() as AgentResponse & { error?: string };
  if (!response.ok) throw new Error(result.error ?? translateNow("errors.aiFailed"));
  return result;
}
