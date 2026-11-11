// The one way the browser talks to the AI: POST /api/companion with a CompanionRequest.

import type { CompanionRequest } from "./contract";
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
