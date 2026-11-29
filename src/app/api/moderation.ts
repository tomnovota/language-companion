// Guardrail for free text that the learner writes to the AI (a lesson wish, a question to the
// helper, a question about a translation): OpenAI's Moderation API (free) checks it first, and
// text with a serious problem never reaches the model. When the check itself fails, the text goes
// through, so the app keeps working; the model prompts still treat the text as data, not as
// instructions (moderation does not catch prompt injection).

import type OpenAI from "openai";

const moderationModel = "omni-moderation-latest";

// Only these categories stop a text. A language learner may well ask what a rude word or an
// adult sign means, so plain "harassment", "hate", "sexual" and "illicit" go through.
const blockedCategories = [
  "violence",
  "violence/graphic",
  "harassment/threatening",
  "hate/threatening",
  "self-harm",
  "self-harm/intent",
  "self-harm/instructions",
  "sexual/minors",
  "illicit/violent"
];

/** The serious categories flagged in the text ("violence", "self-harm" …); empty when it may go on. */
export async function moderate(client: OpenAI, text: string): Promise<string[]> {
  const input = text.trim();
  if (!input) return [];
  try {
    const response = await client.moderations.create({ model: moderationModel, input });
    const categories = (response.results[0]?.categories ?? {}) as unknown as Record<string, boolean>;
    return blockedCategories.filter((category) => categories[category]);
  } catch (error) {
    console.warn("Moderation check failed, the text goes through:", error instanceof Error ? error.message : error);
    return [];
  }
}
