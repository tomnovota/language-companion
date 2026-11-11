// The Supabase client of the browser: sign-in, the user's data and their photos.
// The session is kept in cookies, so the API routes see the same signed-in user.

import { createBrowserClient } from "@supabase/ssr";
import type { SupabaseClient } from "@supabase/supabase-js";

let client: SupabaseClient | null = null;

/** The one browser client of the app. Throws when the Supabase settings are missing. */
export function getSupabase(): SupabaseClient {
  if (client) return client;
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  if (!url || !key) {
    throw new Error("Supabase is not configured. Set NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY (see .env.example).");
  }
  client = createBrowserClient(url, key);
  return client;
}

/** The private storage bucket of the photos, one folder per user (supabase/schema.sql). */
export const photoBucket = "photos";
