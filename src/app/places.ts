// Languages and countries offered in the profile and the Translate language picker, with the
// flag shown next to each. The language names are what is stored and what the model receives, so
// they stay plain English names ("Chinese (Traditional)", not "繁體中文"); the screens show them in
// the interface language with languageLabel() and countryLabel(), from the browser's Intl data.

/** Flag emoji of an ISO 3166-1 alpha-2 country code ("TW" → 🇹🇼). */
export function flagOf(countryCode: string) {
  return countryCode
    .toUpperCase()
    .replace(/[A-Z]/g, (letter) => String.fromCodePoint(0x1f1e6 + letter.charCodeAt(0) - 65));
}

export type LanguageInfo = {
  name: string;
  /** BCP 47 code, used to name the language in the interface language. */
  code: string;
  /** Short label for the language chip on the Translate screen. */
  short: string;
  /** Country whose flag stands for the language. */
  flagCountry: string;
  /** The language's own name, so it can be found by searching in it too. */
  endonym: string;
};

export const languageList: LanguageInfo[] = [
  { name: "Arabic", code: "ar", short: "AR", flagCountry: "SA", endonym: "العربية" },
  { name: "Bengali", code: "bn", short: "BN", flagCountry: "BD", endonym: "বাংলা" },
  { name: "Cantonese", code: "yue", short: "粵", flagCountry: "HK", endonym: "廣東話" },
  { name: "Chinese (Simplified)", code: "zh-Hans", short: "简中", flagCountry: "CN", endonym: "简体中文" },
  { name: "Chinese (Traditional)", code: "zh-Hant", short: "繁中", flagCountry: "TW", endonym: "繁體中文" },
  { name: "Czech", code: "cs", short: "CS", flagCountry: "CZ", endonym: "Čeština" },
  { name: "Danish", code: "da", short: "DA", flagCountry: "DK", endonym: "Dansk" },
  { name: "Dutch", code: "nl", short: "NL", flagCountry: "NL", endonym: "Nederlands" },
  { name: "English", code: "en", short: "EN", flagCountry: "GB", endonym: "English" },
  { name: "Filipino", code: "fil", short: "FIL", flagCountry: "PH", endonym: "Filipino" },
  { name: "Finnish", code: "fi", short: "FI", flagCountry: "FI", endonym: "Suomi" },
  { name: "French", code: "fr", short: "FR", flagCountry: "FR", endonym: "Français" },
  { name: "German", code: "de", short: "DE", flagCountry: "DE", endonym: "Deutsch" },
  { name: "Greek", code: "el", short: "EL", flagCountry: "GR", endonym: "Ελληνικά" },
  { name: "Hebrew", code: "he", short: "HE", flagCountry: "IL", endonym: "עברית" },
  { name: "Hindi", code: "hi", short: "HI", flagCountry: "IN", endonym: "हिन्दी" },
  { name: "Hungarian", code: "hu", short: "HU", flagCountry: "HU", endonym: "Magyar" },
  { name: "Indonesian", code: "id", short: "ID", flagCountry: "ID", endonym: "Bahasa Indonesia" },
  { name: "Italian", code: "it", short: "IT", flagCountry: "IT", endonym: "Italiano" },
  { name: "Japanese", code: "ja", short: "日本語", flagCountry: "JP", endonym: "日本語" },
  { name: "Korean", code: "ko", short: "한국어", flagCountry: "KR", endonym: "한국어" },
  { name: "Malay", code: "ms", short: "MS", flagCountry: "MY", endonym: "Bahasa Melayu" },
  { name: "Norwegian", code: "no", short: "NO", flagCountry: "NO", endonym: "Norsk" },
  { name: "Persian", code: "fa", short: "FA", flagCountry: "IR", endonym: "فارسی" },
  { name: "Polish", code: "pl", short: "PL", flagCountry: "PL", endonym: "Polski" },
  { name: "Portuguese", code: "pt", short: "PT", flagCountry: "PT", endonym: "Português" },
  { name: "Romanian", code: "ro", short: "RO", flagCountry: "RO", endonym: "Română" },
  { name: "Russian", code: "ru", short: "RU", flagCountry: "RU", endonym: "Русский" },
  { name: "Slovak", code: "sk", short: "SK", flagCountry: "SK", endonym: "Slovenčina" },
  { name: "Spanish", code: "es", short: "ES", flagCountry: "ES", endonym: "Español" },
  { name: "Swedish", code: "sv", short: "SV", flagCountry: "SE", endonym: "Svenska" },
  { name: "Thai", code: "th", short: "ไทย", flagCountry: "TH", endonym: "ไทย" },
  { name: "Turkish", code: "tr", short: "TR", flagCountry: "TR", endonym: "Türkçe" },
  { name: "Ukrainian", code: "uk", short: "UK", flagCountry: "UA", endonym: "Українська" },
  { name: "Vietnamese", code: "vi", short: "VI", flagCountry: "VN", endonym: "Tiếng Việt" }
];

const languageByName = new Map(languageList.map((language) => [language.name, language]));

export function languageInfo(name: string): LanguageInfo | undefined {
  return languageByName.get(name);
}

/** Flag of a language, or a globe for a language outside the list. */
export function languageFlag(name: string) {
  const info = languageByName.get(name);
  return info ? flagOf(info.flagCountry) : "🌐";
}

// Intl.DisplayNames per interface language and kind, created once.
const displayNames = new Map<string, Intl.DisplayNames | null>();
function namesOf(locale: string, type: "language" | "region") {
  const key = `${locale}:${type}`;
  if (!displayNames.has(key)) {
    try {
      displayNames.set(key, new Intl.DisplayNames([locale], { type, fallback: "none" }));
    } catch {
      displayNames.set(key, null); // an old browser without Intl.DisplayNames shows the English names
    }
  }
  return displayNames.get(key) ?? null;
}

/**
 * A language of the list ("Chinese (Traditional)") named in the interface language `locale`
 * ("čínština (tradiční)", "中文（繁體）"). English, and names outside the list, stay as they are.
 */
export function languageLabel(name: string, locale: string) {
  const info = languageByName.get(name);
  if (!info || locale === "en") return name;
  const label = namesOf(locale, "language")?.of(info.code);
  return label ? label.charAt(0).toLocaleUpperCase(locale) + label.slice(1) : name;
}

/** [ISO code, English name] of the countries offered as destinations. */
const countryEntries: [string, string][] = [
  ["AR", "Argentina"], ["AU", "Australia"], ["AT", "Austria"], ["BD", "Bangladesh"], ["BE", "Belgium"],
  ["BR", "Brazil"], ["BG", "Bulgaria"], ["KH", "Cambodia"], ["CA", "Canada"], ["CL", "Chile"],
  ["CN", "China"], ["CO", "Colombia"], ["HR", "Croatia"], ["CY", "Cyprus"], ["CZ", "Czechia"],
  ["DK", "Denmark"], ["EG", "Egypt"], ["EE", "Estonia"], ["FI", "Finland"], ["FR", "France"],
  ["DE", "Germany"], ["GR", "Greece"], ["HK", "Hong Kong"], ["HU", "Hungary"], ["IS", "Iceland"],
  ["IN", "India"], ["ID", "Indonesia"], ["IR", "Iran"], ["IE", "Ireland"], ["IL", "Israel"],
  ["IT", "Italy"], ["JP", "Japan"], ["JO", "Jordan"], ["KZ", "Kazakhstan"], ["KE", "Kenya"],
  ["LA", "Laos"], ["LV", "Latvia"], ["LT", "Lithuania"], ["LU", "Luxembourg"], ["MO", "Macau"],
  ["MY", "Malaysia"], ["MT", "Malta"], ["MX", "Mexico"], ["MN", "Mongolia"], ["MA", "Morocco"],
  ["MM", "Myanmar"], ["NP", "Nepal"], ["NL", "Netherlands"], ["NZ", "New Zealand"], ["NG", "Nigeria"],
  ["NO", "Norway"], ["PK", "Pakistan"], ["PE", "Peru"], ["PH", "Philippines"], ["PL", "Poland"],
  ["PT", "Portugal"], ["QA", "Qatar"], ["RO", "Romania"], ["RU", "Russia"], ["SA", "Saudi Arabia"],
  ["RS", "Serbia"], ["SG", "Singapore"], ["SK", "Slovakia"], ["SI", "Slovenia"], ["ZA", "South Africa"],
  ["KR", "South Korea"], ["ES", "Spain"], ["LK", "Sri Lanka"], ["SE", "Sweden"], ["CH", "Switzerland"],
  ["TW", "Taiwan"], ["TH", "Thailand"], ["TR", "Turkey"], ["UA", "Ukraine"], ["AE", "United Arab Emirates"],
  ["GB", "United Kingdom"], ["US", "United States"], ["UY", "Uruguay"], ["UZ", "Uzbekistan"], ["VN", "Vietnam"]
];

export type CountryInfo = { code: string; name: string };
export const countryList: CountryInfo[] = countryEntries.map(([code, name]) => ({ code, name }));

const countryByName = new Map(countryList.map((country) => [country.name.toLowerCase(), country]));

/** A destination country ("Taiwan") named in the interface language `locale`. */
export function countryLabel(name: string, locale: string) {
  const info = countryByName.get(name.trim().toLowerCase());
  if (!info || locale === "en") return name;
  return namesOf(locale, "region")?.of(info.code) ?? name;
}

/** Flag of a country by its name, or a globe for a country outside the list (typed by hand earlier). */
export function countryFlag(name: string) {
  const info = countryByName.get(name.trim().toLowerCase());
  return info ? flagOf(info.code) : "🌐";
}

// ---------------------------------------------------------------- language level

/**
 * Levels offered in the profile, from no knowledge at all. `value` is stored and sent to the
 * model, so it stays English and self-explanatory; the short name on the level buttons and the
 * hint under the axis are the messages "level.<step>" and "level.<step>.hint" (app/i18n).
 */
export const languageLevels = [
  { value: "Absolute beginner", step: 0 },
  { value: "Beginner", step: 1 },
  { value: "Intermediate", step: 2 },
  { value: "Advanced", step: 3 }
] as const;
