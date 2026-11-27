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
