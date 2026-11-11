// Languages of the app's interface, and the translate function used by the screens (through
// useT() in app/preferences.tsx) and by server code (privacy page, API errors).
//
// Adding a language:
//   1. copy app/i18n/messages/en.ts to app/i18n/messages/<code>.ts, type it as Dictionary and
//      translate the values (the compiler lists every missing key);
//   2. add one entry to `locales` below.
// Language and country names need no translation: they come from Intl.DisplayNames (app/places.ts).
//
// The interface language is independent of the profile's languages: those tell the AI what to
// translate from and into, this only changes the texts of the app itself.

import { cs } from "./messages/cs";
import { en } from "./messages/en";
import { zhHant } from "./messages/zh-Hant";

type PluralForm = Intl.LDMLPluralRule;
type SourceKey = keyof typeof en;

/** A key that can be passed to t(): plural keys without their `_one` / `_other` suffix. */
export type MessageKey = { [K in SourceKey]: K extends `${infer Base}_${PluralForm}` ? Base : K }[SourceKey];

/**
 * What a translation must provide: every key of the English source, except plural forms other
 * than `_other`, which each language adds as its grammar needs them.
 */
export type Dictionary =
  Record<Exclude<SourceKey, `${string}_${Exclude<PluralForm, "other">}`>, string> &
  Partial<Record<`${MessageKey}_${PluralForm}`, string>>;

export type LocaleInfo = {
  /** The language's own name, as shown in the language switch. */
  label: string;
  /** Flag shown next to it. */
  flag: string;
  /** The same language in app/places.ts, so it can be named in the other interface languages. */
  language: string;
  /** BCP 47 tag for <html lang>, Intl formatting and Intl.DisplayNames. */
  tag: string;
  messages: Dictionary;
};

export const locales = {
  en: { label: "English", flag: "🇬🇧", language: "English", tag: "en", messages: en },
  cs: { label: "Čeština", flag: "🇨🇿", language: "Czech", tag: "cs", messages: cs },
  "zh-Hant": { label: "繁體中文", flag: "🇹🇼", language: "Chinese (Traditional)", tag: "zh-Hant", messages: zhHant }
} satisfies Record<string, LocaleInfo>;

export type Locale = keyof typeof locales;
export const localeCodes = Object.keys(locales) as Locale[];
export const defaultLocale: Locale = "en";

/**
 * The interface language for a language of app/places.ts: the learner's native language decides
 * the language of the app (page.tsx). A language without its own interface falls back to English.
 */
export function localeForLanguage(language: string): Locale {
  return localeCodes.find((code) => locales[code].language === language) ?? defaultLocale;
}

export function isLocale(value: unknown): value is Locale {
  return typeof value === "string" && value in locales;
}

/**
 * The best interface language for a list of preferred languages (the saved choice, then the
 * browser's or the Accept-Language header's), or English. "zh-TW" and "zh-HK" match "zh-Hant".
 */
export function pickLocale(...preferred: (string | null | undefined)[]): Locale {
  const wanted = preferred
    .flatMap((item) => (item ?? "").split(","))
    .map((item) => item.split(";")[0].trim())
    .filter(Boolean);
  for (const tag of wanted) {
    if (isLocale(tag)) return tag;
    const lower = tag.toLowerCase();
    if (lower.startsWith("zh")) {
      if (/hant|-tw|-hk|-mo/.test(lower) && isLocale("zh-Hant")) return "zh-Hant";
      continue; // Simplified Chinese is not offered: try the next preference
    }
    const base = lower.split("-")[0];
    const match = localeCodes.find((code) => code.toLowerCase() === base);
    if (match) return match;
  }
  return defaultLocale;
}

export type Params = Record<string, string | number>;

const pluralRules = new Map<Locale, Intl.PluralRules>();
function pluralFormOf(locale: Locale, count: number): PluralForm {
  let rules = pluralRules.get(locale);
  if (!rules) {
    rules = new Intl.PluralRules(locales[locale].tag);
    pluralRules.set(locale, rules);
  }
  return rules.select(count);
}

/** The raw template of a key: the locale's plural form or text, falling back to English. */
function templateOf(locale: Locale, key: MessageKey, params?: Params): string {
  const dictionary = locales[locale].messages as Record<string, string | undefined>;
  const source = en as Record<string, string | undefined>;
  const count = params?.count;
  if (typeof count === "number") {
    const plural = dictionary[`${key}_${pluralFormOf(locale, count)}`] ?? dictionary[`${key}_other`]
      ?? source[`${key}_${pluralFormOf(defaultLocale, count)}`] ?? source[`${key}_other`];
    if (plural !== undefined) return plural;
  }
  return dictionary[key] ?? source[key] ?? key;
}

/** The text of `key` in `locale`, with {placeholders} filled in from `params`. */
export function translate(locale: Locale, key: MessageKey, params?: Params): string {
  const template = templateOf(locale, key, params);
  if (!params) return template;
  return template.replace(/\{(\w+)\}/g, (match, name: string) => (params[name] !== undefined ? String(params[name]) : match));
}

/**
 * The text of `key` split at its {placeholders}, each replaced by the given value, which can be
 * any React node (e.g. <strong>…</strong>). The caller renders the returned parts in order.
 */
export function translateParts<T>(locale: Locale, key: MessageKey, values: Record<string, T>, params?: Params): (string | T)[] {
  const template = templateOf(locale, key, params);
  return template.split(/(\{\w+\})/).filter(Boolean).map((part) => {
    const name = /^\{(\w+)\}$/.exec(part)?.[1];
    if (name && name in values) return values[name];
    if (name && params?.[name] !== undefined) return String(params[name]);
    return part;
  });
}

// ---------------------------------------------------------------- theme and stored choices

/** "system" follows the phone's light or dark setting. */
export type ThemePreference = "system" | "light" | "dark";
export const themePreferences: ThemePreference[] = ["system", "light", "dark"];
export function isThemePreference(value: unknown): value is ThemePreference {
  return typeof value === "string" && (themePreferences as string[]).includes(value);
}

/**
 * Both choices are kept per device in cookies, so the server renders the first page in the
 * right language and theme (no flash of English or of the light theme), also before sign-in.
 */
export const localeCookie = "lc-locale";
export const themeCookie = "lc-theme";
