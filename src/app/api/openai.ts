// The OpenAI client for the server routes. The key stays on the server.

import OpenAI from "openai";

export function getClient() {
  if (!process.env.OPENAI_API_KEY) {
    throw new Error("OPENAI_API_KEY is not configured. Add it to milestone2/dev/.env.local (locally) or to the Vercel environment variables.");
  }
  return new OpenAI({ apiKey: process.env.OPENAI_API_KEY });
}
