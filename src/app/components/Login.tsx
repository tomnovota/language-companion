"use client";

// Sign-in screen. The only way in is a Google account: Supabase sends the learner to Google and
// back to /auth/callback, which starts the session and opens the app.

import { useEffect, useState } from "react";
import type { SupabaseClient } from "@supabase/supabase-js";
import { localeCodes, locales } from "../i18n";
import { useI18n, usePreferences } from "../preferences";

export function Login({ supabase }: { supabase: SupabaseClient }) {
  const { t, upper } = useI18n();
  const { locale, setLocale } = usePreferences();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (new URLSearchParams(window.location.search).get("signin") === "failed") {
      setError(t("login.failed"));
      window.history.replaceState(null, "", "/");
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function signInWithGoogle() {
    setBusy(true);
    setError("");
    const { error: googleError } = await supabase.auth.signInWithOAuth({
      provider: "google",
      // Google always asks which account to use, so another account (e.g. a demo one) can be chosen.
      options: { redirectTo: `${window.location.origin}/auth/callback`, queryParams: { prompt: "select_account" } }
    });
    // On success the browser is already on its way to Google.
    if (googleError) {
      setError(googleError.message);
      setBusy(false);
    }
  }

  return (
    <section className="login-screen">
      <p className="eyebrow">{upper(t("app.name"))}</p>
      <h1>{t("login.titleStart")} <em>{t("login.titleEmphasis")}</em></h1>
      <p className="login-lead">{t("login.lead")}</p>

      {error && <div className="error-banner" role="alert">{error}</div>}

      <button className="google-button" type="button" onClick={() => void signInWithGoogle()} disabled={busy}>
        <GoogleMark />
        {busy ? t("login.opening") : t("login.google")}
      </button>

      <p className="login-privacy">{t("login.privacy")} <a href="/privacy">{t("profile.privacy")}</a>.</p>

      {/* The app language can be chosen before signing in; later it is in Profile → App. */}
      <div className="locale-switch" role="radiogroup" aria-label={t("profile.uiLanguage")}>
        {localeCodes.map((code) => (
          <button key={code} className={code === locale ? "active" : ""} type="button" role="radio" aria-checked={code === locale} lang={locales[code].tag} onClick={() => setLocale(code)}>{locales[code].label}</button>
        ))}
      </div>
    </section>
  );
}

// The multicolour Google "G", as Google's sign-in guidelines ask for on the button.
function GoogleMark() {
  return (
    <svg width="18" height="18" viewBox="0 0 48 48" aria-hidden="true">
      <path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z" />
      <path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z" />
      <path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z" />
      <path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z" />
    </svg>
  );
}
