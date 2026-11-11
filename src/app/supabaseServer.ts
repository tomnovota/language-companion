// Supabase clients for the server: route handlers and the middleware.

import { createServerClient } from "@supabase/ssr";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { cookies } from "next/headers";

function settings() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  if (!url || !key) throw new Error("Supabase is not configured. Set NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY.");
  return { url, key };
}

/**
 * A client acting as the user who sent the request (their session cookies), so row level
 * security applies exactly as in the browser.
 */
export function createUserClient(): SupabaseClient {
  const { url, key } = settings();
  const cookieStore = cookies();
  return createServerClient(url, key, {
    cookies: {
      getAll: () => cookieStore.getAll(),
      setAll: (items) => {
        try {
          items.forEach(({ name, value, options }) => cookieStore.set(name, value, options));
        } catch {
          // Called while rendering, where cookies cannot be set; the middleware refreshes them.
        }
      }
    }
  });
}

/**
 * A client with full access, bypassing row level security. Used only to delete an account, and
 * only on the server: SUPABASE_SECRET_KEY must never reach the browser.
 */
export function createAdminClient(): SupabaseClient {
  const { url } = settings();
  const secret = process.env.SUPABASE_SECRET_KEY;
  if (!secret) throw new Error("SUPABASE_SECRET_KEY is not configured.");
  return createClient(url, secret, { auth: { autoRefreshToken: false, persistSession: false } });
}
