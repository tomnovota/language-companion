// Languages and countries offered in the profile and the Translate language picker, with the
// flag shown next to each. The language names are what the model receives, so they stay plain
// English names ("Chinese (Traditional)", not "繁體中文").

/** Flag emoji of an ISO 3166-1 alpha-2 country code ("TW" → 🇹🇼). */
export function flagOf(countryCode: string) {
  return countryCode
    .toUpperCase()
    .replace(/[A-Z]/g, (letter) => String.fromCodePoint(0x1f1e6 + letter.charCodeAt(0) - 65));
}

export type LanguageInfo = {
  name: string;
  /** Short label for the language chip on the Translate screen. */
  short: string;
  /** Country whose flag stands for the language. */
  flagCountry: string;
  /** The language's own name, so it can be found by searching in it too. */
  endonym: string;
};

export const languageList: LanguageInfo[] = [
  { name: "Arabic", short: "AR", flagCountry: "SA", endonym: "العربية" },
  { name: "Bengali", short: "BN", flagCountry: "BD", endonym: "বাংলা" },
  { name: "Cantonese", short: "粵", flagCountry: "HK", endonym: "廣東話" },
  { name: "Chinese (Simplified)", short: "简中", flagCountry: "CN", endonym: "简体中文" },
  { name: "Chinese (Traditional)", short: "繁中", flagCountry: "TW", endonym: "繁體中文" },
  { name: "Czech", short: "CS", flagCountry: "CZ", endonym: "Čeština" },
  { name: "Danish", short: "DA", flagCountry: "DK", endonym: "Dansk" },
  { name: "Dutch", short: "NL", flagCountry: "NL", endonym: "Nederlands" },
  { name: "English", short: "EN", flagCountry: "GB", endonym: "English" },
  { name: "Filipino", short: "FIL", flagCountry: "PH", endonym: "Filipino" },
  { name: "Finnish", short: "FI", flagCountry: "FI", endonym: "Suomi" },
  { name: "French", short: "FR", flagCountry: "FR", endonym: "Français" },
  { name: "German", short: "DE", flagCountry: "DE", endonym: "Deutsch" },
  { name: "Greek", short: "EL", flagCountry: "GR", endonym: "Ελληνικά" },
  { name: "Hebrew", short: "HE", flagCountry: "IL", endonym: "עברית" },
  { name: "Hindi", short: "HI", flagCountry: "IN", endonym: "हिन्दी" },
  { name: "Hungarian", short: "HU", flagCountry: "HU", endonym: "Magyar" },
  { name: "Indonesian", short: "ID", flagCountry: "ID", endonym: "Bahasa Indonesia" },
  { name: "Italian", short: "IT", flagCountry: "IT", endonym: "Italiano" },
  { name: "Japanese", short: "日本語", flagCountry: "JP", endonym: "日本語" },
  { name: "Korean", short: "한국어", flagCountry: "KR", endonym: "한국어" },
  { name: "Malay", short: "MS", flagCountry: "MY", endonym: "Bahasa Melayu" },
  { name: "Norwegian", short: "NO", flagCountry: "NO", endonym: "Norsk" },
  { name: "Persian", short: "FA", flagCountry: "IR", endonym: "فارسی" },
  { name: "Polish", short: "PL", flagCountry: "PL", endonym: "Polski" },
  { name: "Portuguese", short: "PT", flagCountry: "PT", endonym: "Português" },
  { name: "Romanian", short: "RO", flagCountry: "RO", endonym: "Română" },
  { name: "Russian", short: "RU", flagCountry: "RU", endonym: "Русский" },
  { name: "Slovak", short: "SK", flagCountry: "SK", endonym: "Slovenčina" },
  { name: "Spanish", short: "ES", flagCountry: "ES", endonym: "Español" },
  { name: "Swedish", short: "SV", flagCountry: "SE", endonym: "Svenska" },
  { name: "Thai", short: "ไทย", flagCountry: "TH", endonym: "ไทย" },
  { name: "Turkish", short: "TR", flagCountry: "TR", endonym: "Türkçe" },
  { name: "Ukrainian", short: "UK", flagCountry: "UA", endonym: "Українська" },
  { name: "Vietnamese", short: "VI", flagCountry: "VN", endonym: "Tiếng Việt" }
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

/** Flag of a country by its name, or a globe for a country outside the list (typed by hand earlier). */
export function countryFlag(name: string) {
  const info = countryByName.get(name.trim().toLowerCase());
  return info ? flagOf(info.code) : "🌐";
}

// ---------------------------------------------------------------- language level

/**
 * Levels offered in the profile, from no knowledge at all. `value` is stored and sent to the
 * model, so it has to be self-explanatory; `label` is the short name on the level buttons.
 */
export const languageLevels = [
  { value: "Absolute beginner", label: "None", step: "0", hint: "I don't know the language at all yet" },
  { value: "Beginner", label: "Beginner", step: "1", hint: "A few words and greetings" },
  { value: "Intermediate", label: "Intermediate", step: "2", hint: "Simple everyday conversations" },
  { value: "Advanced", label: "Advanced", step: "3", hint: "Most situations, with some gaps" }
] as const;
