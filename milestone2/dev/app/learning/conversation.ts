export type Conversation = {
  situation: string;
  roles: { learner: string; partner: string };
  turns: { speaker: "learner" | "partner"; target: string; meaning: string }[];
};
const text = { type: "string" };
export const conversationSchema = {
  type: "object", additionalProperties: false,
  properties: {
    situation: text,
    roles: { type: "object", additionalProperties: false, properties: { learner: text, partner: text }, required: ["learner", "partner"] },
    turns: { type: "array", minItems: 4, maxItems: 6, items: {
      type: "object", additionalProperties: false,
      properties: { speaker: { type: "string", enum: ["learner", "partner"] }, target: text, meaning: text },
      required: ["speaker", "target", "meaning"]
    } }
  }, required: ["situation", "roles", "turns"]
};
const isText = (value: unknown): value is string => typeof value === "string" && value.trim().length > 0;
export function isConversation(value: unknown): value is Conversation {
  if (!value || typeof value !== "object") return false;
  const card = value as Conversation;
  return isText(card.situation) && !!card.roles && isText(card.roles.learner) && isText(card.roles.partner) &&
    Array.isArray(card.turns) && card.turns.length >= 4 && card.turns.length <= 6 &&
    card.turns.every((turn, index) => turn && ["learner", "partner"].includes(turn.speaker) &&
      isText(turn.target) && isText(turn.meaning) && (index === 0 || turn.speaker !== card.turns[index - 1].speaker));
}
