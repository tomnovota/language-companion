// Where Google sign-in (the only way to sign in) returns to: exchanges the one-time code for a session (stored in
// cookies) and opens the app.

import { NextResponse } from "next/server";
import { createUserClient } from "../../supabaseServer";

export async function GET(request: Request) {
  const url = new URL(request.url);
  const code = url.searchParams.get("code");
  if (code) {
    const { error } = await createUserClient().auth.exchangeCodeForSession(code);
    if (!error) return NextResponse.redirect(new URL("/", url.origin));
    console.error("Sign-in failed:", error.message);
  }
  return NextResponse.redirect(new URL("/?signin=failed", url.origin));
}
