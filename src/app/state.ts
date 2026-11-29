// Everything the app remembers for one user: the profile, the saved encounters, the history
// categories and the Learn screen. The database is the main copy (app/sync.ts); the browser keeps
// a copy of the same shape, so the app opens at once and keeps working offline.

import { piecesAsText, type CardStatus, type Encounter, type Phrase, type Profile, type TextPiece } from "./contract";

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
    pages: [(() => {
      const pieces: TextPiece[] = [
        { role: "heading", original: "蛋餅", translation: "Egg crêpes", pronunciation: "dànbǐng", value: "", group: 1, align: "start" },
        { role: "item", original: "原味蛋餅", translation: "Plain egg crêpe", pronunciation: "yuánwèi dànbǐng", value: "$30", group: 1, align: "start" },
        { role: "item", original: "起司蛋餅", translation: "Cheese egg crêpe", pronunciation: "qǐsī dànbǐng", value: "$40", group: 1, align: "start" },
        { role: "item", original: "玉米蛋餅", translation: "Corn egg crêpe", pronunciation: "yùmǐ dànbǐng", value: "$45", group: 1, align: "start" },
        { role: "heading", original: "飲料", translation: "Drinks", pronunciation: "yǐnliào", value: "", group: 2, align: "start" },
        { role: "item", original: "豆漿（大）", translation: "Soy milk (large)", pronunciation: "dòujiāng (dà)", value: "$25", group: 2, align: "start" },
        { role: "item", original: "紅茶（大）", translation: "Black tea (large)", pronunciation: "hóngchá (dà)", value: "$20", group: 2, align: "start" },
        { role: "note", original: "內用請先付款", translation: "Eating in: please pay first", pronunciation: "nèiyòng qǐng xiān fùkuǎn", value: "", group: 3, align: "center" }
      ];
      return { original: piecesAsText(pieces, "original"), translation: piecesAsText(pieces, "translation"), layout: "menu", pieces };
    })()],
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
