"use client";

// The device's interface preferences: the app language and the light/dark theme. Both are kept
// in cookies (app/i18n/index.ts), read by app/layout.tsx on the server so the first paint is
// already right, and changed here from the profile or the sign-in screen.
//
//   const { t, tParts, locale, languageName, countryName } = useI18n();
//   const { theme, setTheme, setLocale } = usePreferences();

import { Fragment, createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import {
  defaultLocale,
  locales,
  localeCookie,
  themeCookie,
  translate,
  translateParts,
  type Locale,
  type MessageKey,
  type Params,
  type ThemePreference
} from "./i18n";
import { countryLabel, languageLabel } from "./places";

type Preferences = {
  locale: Locale;
  setLocale: (locale: Locale) => void;
  theme: ThemePreference;
  setTheme: (theme: ThemePreference) => void;
};

const PreferencesContext = createContext<Preferences | null>(null);

// The language of the screens, also for code outside components (speech, photo and upload
// errors) that creates texts when something happens.
let currentLocale: Locale = defaultLocale;

/** A text in the current interface language, for code that is not a React component. */
export function translateNow(key: MessageKey, params?: Params) {
  return translate(currentLocale, key, params);
}

function saveCookie(name: string, value: string) {
  document.cookie = `${name}=${encodeURIComponent(value)}; path=/; max-age=31536000; samesite=lax`;
}

// Puts the theme on <html>: data-theme is "light" or "dark" (what the CSS reads), resolved from
// the preference and, for "system", from the phone's setting. The browser bar follows the app colour.
function applyTheme(theme: ThemePreference) {
  const root = document.documentElement;
  const dark = theme === "dark" || (theme === "system" && window.matchMedia("(prefers-color-scheme: dark)").matches);
  root.dataset.theme = dark ? "dark" : "light";
  root.dataset.themePreference = theme;
  const background = getComputedStyle(root).getPropertyValue("--cream").trim();
  if (background) document.querySelectorAll('meta[name="theme-color"]').forEach((meta) => meta.setAttribute("content", background));
}

export function PreferencesProvider({ initialLocale, initialTheme, children }: { initialLocale: Locale; initialTheme: ThemePreference; children: ReactNode }) {
  const [locale, setLocaleState] = useState(initialLocale);
  const [theme, setThemeState] = useState(initialTheme);
  currentLocale = locale;

  useEffect(() => {
    document.documentElement.lang = locales[locale].tag;
    saveCookie(localeCookie, locale);
  }, [locale]);

  useEffect(() => {
    applyTheme(theme);
    if (theme !== "system") return;
    // Following the system: switch along when the phone changes between light and dark.
    const media = window.matchMedia("(prefers-color-scheme: dark)");
    const onChange = () => applyTheme("system");
    media.addEventListener("change", onChange);
    return () => media.removeEventListener("change", onChange);
  }, [theme]);

  const setTheme = useCallback((value: ThemePreference) => {
    setThemeState(value);
    saveCookie(themeCookie, value);
  }, []);

  const value = useMemo(() => ({ locale, setLocale: setLocaleState, theme, setTheme }), [locale, theme, setTheme]);
  return <PreferencesContext.Provider value={value}>{children}</PreferencesContext.Provider>;
}

export function usePreferences(): Preferences {
  const preferences = useContext(PreferencesContext);
  if (!preferences) throw new Error("usePreferences must be used inside PreferencesProvider.");
  return preferences;
}

/** Texts and names in the interface language. */
export function useI18n() {
  const { locale } = usePreferences();
  return useMemo(() => {
    const tag = locales[locale].tag;
    return {
      locale,
      /** The text of a key, with {placeholders} filled in; `count` picks the plural form. */
      t: (key: MessageKey, params?: Params) => translate(locale, key, params),
      /** The text of a key with React nodes in its placeholders, e.g. a <strong> language name. */
      tParts: (key: MessageKey, values: Record<string, ReactNode>, params?: Params) =>
        translateParts(locale, key, values, params).map((part, index) => <Fragment key={index}>{part}</Fragment>),
      /** Upper case for the small monospace labels, correct for every language. */
      upper: (text: string) => text.toLocaleUpperCase(tag),
      /** A language of app/places.ts ("Chinese (Traditional)") in the interface language. */
      languageName: (name: string) => languageLabel(name, tag),
      /** A destination country ("Taiwan") in the interface language. */
      countryName: (name: string) => countryLabel(name, tag)
    };
  }, [locale]);
}

export type I18n = ReturnType<typeof useI18n>;
