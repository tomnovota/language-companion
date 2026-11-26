// The deck of the Learn screen: the lessons the AI prepared, the ones the learner removed, and the
// day lessons were last prepared. For now it is kept in this browser only (not in the database),
// under its own key, so the synced data in app/sync.ts stays as it is.

import { dismissReasons, lessonSources, maxDismissed, maxLessons, type DismissedLesson, type Lesson } from "./contract";

export type LessonStore = {
  lessons: Lesson[];
  dismissed: DismissedLesson[];
  /** The local day (todayKey) lessons were last prepared; the deck is filled once a day by itself. */
  preparedDate: string;
};

export const emptyLessonStore: LessonStore = { lessons: [], dismissed: [], preparedDate: "" };

const storageKey = (userId: string) => `lc-lessons:${userId}`;

function isLesson(value: unknown): value is Lesson {
  const lesson = value as Partial<Lesson> | null;
  return Boolean(lesson) && typeof lesson?.id === "string" && typeof lesson.title === "string" && typeof lesson.why === "string"
    && typeof lesson.emoji === "string" && (lessonSources as readonly string[]).includes(String(lesson.source)) && Array.isArray(lesson.phrases);
}

// Lessons saved before they taught phrases keep their items under "words"; they are read as phrases.
function withPhrases(value: unknown): unknown {
  const lesson = value as (Partial<Lesson> & { words?: unknown }) | null;
  if (!lesson || typeof lesson !== "object" || Array.isArray(lesson.phrases) || !Array.isArray(lesson.words)) return value;
  const { words, ...rest } = lesson;
  return { ...rest, phrases: words };
}

function isDismissed(value: unknown): value is DismissedLesson {
  const item = value as Partial<DismissedLesson> | null;
  return Boolean(item) && typeof item?.title === "string" && typeof item.at === "number"
    && (item.reason === undefined || (dismissReasons as readonly string[]).includes(item.reason));
}

export function readLessonStore(userId: string): LessonStore {
  try {
    const saved = JSON.parse(localStorage.getItem(storageKey(userId)) ?? "null") as Partial<LessonStore> | null;
    if (!saved || typeof saved !== "object") return emptyLessonStore;
    return {
      lessons: (Array.isArray(saved.lessons) ? saved.lessons : []).map(withPhrases).filter(isLesson).slice(0, maxLessons),
      dismissed: (Array.isArray(saved.dismissed) ? saved.dismissed : []).filter(isDismissed).slice(0, maxDismissed),
      preparedDate: typeof saved.preparedDate === "string" ? saved.preparedDate : ""
    };
  } catch {
    return emptyLessonStore;
  }
}

export function writeLessonStore(userId: string, store: LessonStore) {
  try {
    localStorage.setItem(storageKey(userId), JSON.stringify(store));
  } catch {
    // Storage is full or blocked: the deck lives on in memory for this visit.
  }
}

/** Removes the deck from this browser, e.g. when signing out on a shared phone. */
export function clearLessonStore(userId: string) {
  try {
    localStorage.removeItem(storageKey(userId));
  } catch {
    // nothing to remove
  }
}
