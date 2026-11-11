// Everything the app remembers for one user: the profile, the saved encounters, the history
// categories and the Learn screen. The database is the main copy (app/sync.ts); the browser keeps
// a copy of the same shape, so the app opens at once and keeps working offline.

import type { CardStatus, Encounter, Phrase, Profile } from "./contract";

export type AppData = {
  profile: Profile;
  encounters: Encounter[];
  categories: string[];
  cards: Phrase[];
  /** How each card was last marked. */
  cardStatus: Record<string, CardStatus>;
  /** When each card was last marked. */
  cardMarkedAt: Record<string, number>;
  /** Cards practised on `reviewedDate`. */
  reviewed: number;
  reviewedDate: string;
};

export const initialProfile: Profile = {
  native: "English",
  learning: "Chinese (Traditional)",
  country: "Taiwan",
  reason: "University exchange semester",
  level: "Beginner",
  nationality: "",
  age: "",
  occupation: "",
  note: "",
  feedback: "",
  dailyGoal: "10"
};

/** Local calendar day, used to reset the daily practice count. */
export function todayKey() {
  return new Date().toLocaleDateString("en-CA");
}

/** An example encounter every new account starts with, to explore the interface. */
export function seedEncounter(): Encounter {
  return {
    id: "breakfast",
    createdAt: Date.now(),
    title: "Ordering breakfast in Taipei",
    situation: "Taiwanese breakfast shop menu",
    helpMode: "Auto",
    languages: { from: "Chinese (Traditional)", to: "English" },
    pages: [{
      original: "## 蛋餅\n\n| 品項 | 價格 |\n| --- | --- |\n| 原味蛋餅 | $30 |\n| 起司蛋餅 | $40 |\n| 玉米蛋餅 | $45 |\n\n## 飲料\n\n| 品項 | 價格 |\n| --- | --- |\n| 豆漿（大） | $25 |\n| 紅茶（大） | $20 |\n\n老闆，我要一個起司蛋餅和一杯大杯豆漿。",
      translation: "## Egg crêpes\n\n| Item | Price |\n| --- | --- |\n| Plain egg crêpe | $30 |\n| Cheese egg crêpe | $40 |\n| Corn egg crêpe | $45 |\n\n## Drinks\n\n| Item | Price |\n| --- | --- |\n| Soy milk (large) | $25 |\n| Black tea (large) | $20 |\n\nBoss, I'd like one cheese egg crêpe and a large soy milk."
    }],
    whatToDo: "1. Order by pointing at the item and saying **我要一個起司蛋餅** (wǒ yào yí ge qǐsī dànbǐng, I'd like one cheese egg crêpe).\n2. Breakfast shops are busiest and cheapest before 10:00, so popular items can sell out.\n3. Soy milk can be sweet (**甜豆漿**) or savoury (**鹹豆漿**); ask for **我要甜的** (wǒ yào tián de, I'd like the sweet one).",
    messages: []
  };
}

/** What a brand-new account starts with. */
export function defaultData(): AppData {
  return { profile: initialProfile, encounters: [seedEncounter()], categories: [], cards: [], cardStatus: {}, cardMarkedAt: {}, reviewed: 0, reviewedDate: todayKey() };
}

/**
 * A new account, which first shows the welcome screen (onboarded: false). The native language is
 * preselected from the app's current language (the browser's or the one chosen on sign-in).
 */
export function newAccountData(native: string): AppData {
  const data = defaultData();
  return { ...data, profile: withNative({ ...data.profile, onboarded: false }, native) };
}

/** The profile with another native language; the language being learned must differ from it. */
export function withNative(profile: Profile, native: string): Profile {
  const learning = profile.learning !== native ? profile.learning : native === "English" ? initialProfile.learning : "English";
  return { ...profile, native, learning };
}

// Encounters saved by an older version of the app (source, scenario, advice, insight, phrases;
// one original and translation instead of pages) are converted to the current shape, so a
// history saved in the browser keeps working.
export type SavedEncounter = Partial<Encounter> & { source?: string; scenario?: string; advice?: string[]; date?: string; original?: string; translation?: string };
export function upgradeEncounter(saved: SavedEncounter): Encounter {
  return {
    id: saved.id ?? `${Date.now()}-${Math.random()}`,
    createdAt: saved.createdAt ?? Date.now(),
    title: saved.title ?? "Saved translation",
    situation: saved.situation ?? saved.scenario ?? "",
    helpMode: saved.helpMode ?? "Auto",
    languages: saved.languages ?? { from: "Detect", to: "English" },
    pages: saved.pages?.length ? saved.pages : [{ original: saved.original ?? saved.source ?? "", translation: saved.translation ?? "" }],
    whatToDo: saved.whatToDo ?? (saved.advice ?? []).map((item) => `- ${item}`).join("\n"),
    messages: saved.messages ?? [],
    category: saved.category,
    dialogue: saved.dialogue
  };
}

/** The practice count belongs to one day only; a new day starts at zero. */
export function forToday(data: AppData): AppData {
  const today = todayKey();
  return data.reviewedDate === today ? data : { ...data, reviewed: 0, reviewedDate: today };
}

// The JSON stored in the browser. Its shape is the one the app used before accounts existed
// ("lingo-state"), so an old browser history can be read with the same code.
type StoredState = {
  profile?: Profile;
  encounters?: SavedEncounter[];
  categories?: string[];
  learn?: { cards?: Phrase[]; status?: Record<string, CardStatus>; markedAt?: Record<string, number>; reviewed?: number; date?: string };
};

/** Reads the browser copy; null when there is none or it cannot be read. */
export function parseStoredData(json: string | null): AppData | null {
  if (!json) return null;
  try {
    const parsed = JSON.parse(json) as StoredState;
    const status = parsed.learn?.status ?? {};
    // Cards marked before the stamps existed get the moment their card was created, which is part of the id.
    const stamps = { ...(parsed.learn?.markedAt ?? {}) };
    for (const id of Object.keys(status)) {
      if (!stamps[id]) stamps[id] = Number(id.split("-")[0]) || Date.now();
    }
    return forToday({
      profile: { ...initialProfile, ...parsed.profile },
      encounters: (parsed.encounters ?? []).map(upgradeEncounter),
      categories: Array.isArray(parsed.categories) ? parsed.categories.filter((item) => typeof item === "string") : [],
      cards: parsed.learn?.cards ?? [],
      cardStatus: status,
      cardMarkedAt: stamps,
      reviewed: parsed.learn?.reviewed ?? 0,
      reviewedDate: parsed.learn?.date ?? ""
    });
  } catch {
    return null;
  }
}

export function stringifyData(data: AppData) {
  const stored: StoredState = {
    profile: data.profile,
    encounters: data.encounters,
    categories: data.categories,
    learn: { cards: data.cards, status: data.cardStatus, markedAt: data.cardMarkedAt, reviewed: data.reviewed, date: data.reviewedDate }
  };
  return JSON.stringify(stored);
}

/** Browser key of the data saved before accounts existed; moved into the first account signed in here. */
export const legacyStorageKey = "lingo-state";
