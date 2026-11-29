"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import type { SupabaseClient, User } from "@supabase/supabase-js";
import { activitySettled, logActivity, quoted } from "./activity";
import { forgetEncounter } from "./agentMemory";
import { requestAgent, requestAI, streamAI } from "./client";
import { History } from "./components/History";
import { BookmarkIcon, CloseIcon, LearnIcon, ProfileIcon, TranslateIcon } from "./components/Icons";
import { Learn, type SimulationState, type WarmupOutcome, type WarmupState } from "./components/Learn";
import { Login } from "./components/Login";
import { ProfileScreen } from "./components/ProfileScreen";
import type { AgentRun } from "./components/AgentMemory";
import { TranslateHome } from "./components/TranslateHome";
import { TranslateResult } from "./components/TranslateResult";
import { makeThumbnail } from "./photos";
import { useI18n, usePreferences } from "./preferences";
import { localeForLanguage, locales } from "./i18n";
import { Welcome } from "./components/Welcome";
import { initialProfile, legacyStorageKey, newAccountData, parseStoredData, todayKey, withNative, type AppData } from "./state";
import { getSupabase } from "./supabaseClient";
import { CloudSync, deletePhotos, uploadPhoto, type SyncStatus } from "./sync";
import { clearLessonStore, readLessonStore, writeLessonStore, type LessonStore } from "./lessons";
import {
  dailyGoalOf,
  isPlayableGame,
  joinPages,
  playableGames,
  practiceOf,
  favoritesCategory,
  uncategorized,
  maxDismissed,
  maxHistoryEntries,
  maxLessons,
  plainLessonTitle,
  simulationKindFor,
  type AgentResponse,
  type AgentTrigger,
  type LessonPlan,
  type CardStatus,
  type DismissReason,
  type Encounter,
  type FollowUpResult,
  type AnswerStreamEvent,
  type EncounterPage,
  type TranslateStreamEvent,
  type PronunciationResult,
  type HistoryEntry,
  type LanguagePair,
  type LearnResult,
  type Lesson,
  type LessonsResult,
  type LessonTrigger,
  type MiniGame,
  type Phrase,
  type PracticeSettings,
  type Profile,
  type SavedPrompt,
  type Scenario,
  type SimulationKind,
  type SimulationResult,
  type TranslationResult,
  type WarmupResult
} from "./contract";

// The screens of the app. The AI contract (profile, encounter, card, request and result shapes)
// lives in app/contract.ts, so the request builders below use the same types as the route.
type Screen = "translate" | "history" | "learn" | "profile";

// Local date and time for the AI, so it can take the time of day into account (e.g. breakfast, closing time).
function localTimeNow() {
  return new Date().toLocaleString("en-GB", { weekday: "long", day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" });
}

// The items in random order.
function shuffled<T>(items: readonly T[]) {
  const copy = [...items];
  for (let index = copy.length - 1; index > 0; index--) {
    const other = Math.floor(Math.random() * (index + 1));
    [copy[index], copy[other]] = [copy[other], copy[index]];
  }
  return copy;
}

// The saved translations, newest first, as learning material for cards and lessons.
/** A new encounter in a few lines, for the agent: title, situation and the start of the text. */
function encounterFact(encounter: Encounter) {
  const text = encounter.pages.map((page) => page.original).join("\n").replace(/\s+/g, " ").trim();
  return `New translation "${encounter.title}": ${encounter.situation}\nText: ${text.slice(0, 1000)}`;
}

function historyForAI(items: Encounter[]): HistoryEntry[] {
  return items.slice(0, maxHistoryEntries).map((item) => ({
    id: item.id,
    savedAt: new Date(item.createdAt).toISOString(),
    title: item.title,
    situation: item.situation,
    original: joinPages(item.pages, "original"),
    translation: joinPages(item.pages, "translation"),
    questions: item.messages.filter((message) => message.role === "user").map((message) => message.text)
  }));
}

// The app frame around every screen, also around sign-in and loading.
function Shell({ children }: { children: ReactNode }) {
  const { t } = useI18n();
  return (
    <main className="app-shell">
      <div className="phone-frame">
        <header className="topbar"><span className="brand">{t("app.name")}</span></header>
        <div className="content">{children}</div>
      </div>
    </main>
  );
}

// Signs the learner in before anything else: the app is only for signed-in users, whose data
// lives in their account. The app is mounted per user, so signing out clears everything.
export default function Page() {
  const { t } = useI18n();
  const [supabase, setSupabase] = useState<SupabaseClient | null>(null);
  const [setupError, setSetupError] = useState("");
  const [user, setUser] = useState<User | null | undefined>(undefined); // undefined = not known yet

  useEffect(() => {
    let client: SupabaseClient;
    try {
      client = getSupabase();
    } catch (reason: unknown) {
      setSetupError(reason instanceof Error ? reason.message : t("app.supabaseMissing"));
      return;
    }
    setSupabase(client);
    void client.auth.getSession().then(({ data }) => setUser(data.session?.user ?? null));
    const { data: { subscription } } = client.auth.onAuthStateChange((_event, session) => setUser(session?.user ?? null));
    return () => subscription.unsubscribe();
  }, []);

  if (setupError) return <Shell><div className="error-banner">{setupError}</div></Shell>;
  if (!supabase || user === undefined) return <Shell><p className="loading-note">{t("common.loading")}</p></Shell>;
  if (!user) return <Shell><Login supabase={supabase} /></Shell>;
  return <CompanionApp key={user.id} supabase={supabase} userId={user.id} email={user.email ?? ""} />;
}

function CompanionApp({ supabase, userId, email }: { supabase: SupabaseClient; userId: string; email: string }) {
  const { t } = useI18n();
  const { locale, setLocale } = usePreferences();
  const [screen, setScreen] = useState<Screen>("translate");
  const [profileReturnScreen, setProfileReturnScreen] = useState<Screen>("translate"); // where the ✕ on the profile goes back to
  const [profile, setProfile] = useState<Profile>(initialProfile);
  const [encounters, setEncounters] = useState<Encounter[]>([]);
  const [categories, setCategories] = useState<string[]>([]); // the learner's own history categories
  const [active, setActive] = useState<Encounter | null>(null);
  const [scenario, setScenario] = useState<Scenario>("Auto");
  const [customPrompt, setCustomPrompt] = useState("");
  // Language pair chosen on the Translate screen; null = the profile's pair (learning → native).
  const [chosenLanguagePair, setChosenLanguagePair] = useState<LanguagePair | null>(null);
  const languagePair = chosenLanguagePair ?? { from: profile.learning, to: profile.native }; // the learner's own instruction for the "Custom prompt" mode
  const [input, setInput] = useState("");
  const [question, setQuestion] = useState("");
  const [loading, setLoading] = useState(false);
  // The translation whose text is still coming in, shown on the result screen as it arrives.
  const [streamingId, setStreamingId] = useState("");
  const streamingRef = useRef("");
  const [answerDraft, setAnswerDraft] = useState(""); // a follow-up answer while it is being written
  // Learn screen: generated cards, the mark of each card, and today's practice count.
  const [cards, setCards] = useState<Phrase[]>([]);
  const [cardStatus, setCardStatus] = useState<Record<string, CardStatus>>({});
  const [cardMarkedAt, setCardMarkedAt] = useState<Record<string, number>>({}); // when each card was last marked
  const [reviewed, setReviewed] = useState(0);
  const [reviewedDate, setReviewedDate] = useState("");
  const [learnLoading, setLearnLoading] = useState(false);
  const [learnError, setLearnError] = useState("");
  // Learn screen: the deck of lessons the AI prepared (kept in this browser, see app/lessons.ts).
  const [lessonStore, setLessonStore] = useState<LessonStore>(() => readLessonStore(userId));
  const [lessonsLoading, setLessonsLoading] = useState(false);
  const [lessonsError, setLessonsError] = useState("");
  const lessonsBusy = useRef(false); // one lesson request at a time
  const autoPrepared = useRef(""); // the day the deck was filled by itself in this visit
  const agentQueue = useRef<Promise<unknown>>(Promise.resolve()); // agent runs, one after another
  const [agentRuns, setAgentRuns] = useState<AgentRun[]>([]); // the last runs with their steps, development only
  const dailyRun = useRef<Promise<number> | null>(null); // this visit's daily agent run: lessons added
  // Read by requests that finish later, when the state they started with may be out of date.
  const lessonsRef = useRef(lessonStore.lessons);
  lessonsRef.current = lessonStore.lessons;
  const dismissedRef = useRef(lessonStore.dismissed);
  dismissedRef.current = lessonStore.dismissed;
  const screenRef = useRef(screen);
  screenRef.current = screen;
  // Focus mode: while a warm-up is played, the header and the bottom bar are hidden.
  const [focusMode, setFocusMode] = useState(false);
  // The warm-up of each opened lesson, prepared once while the learner looks at the lesson's phrases.
  const [warmups, setWarmups] = useState<Record<string, WarmupState>>({});
  const warmupsRef = useRef(warmups); // updated at once, so a second call never asks twice
  function setWarmup(id: string, state: WarmupState) {
    warmupsRef.current = { ...warmupsRef.current, [id]: state };
    setWarmups(warmupsRef.current);
  }
  // Bumped when the learning settings change: warm-ups and simulations prepared for the old
  // settings are dropped, and one still on its way for them is ignored when it arrives.
  const practiceRound = useRef(0);
  // The settings are only about the warm-up, so a simulation already prepared (or its kind the
  // learner picked) stays.
  function changePractice(practice: PracticeSettings) {
    setProfile((current) => ({ ...current, practice }));
    practiceRound.current += 1;
    warmupsRef.current = {};
    setWarmups({});
  }
  // The simulation of each lesson, asked for while its warm-up is played.
  const [simulations, setSimulations] = useState<Record<string, SimulationState>>({});
  const simulationsRef = useRef(simulations); // updated at once, so a second call never asks twice
  const simulationRequests = useRef<Record<string, number>>({}); // the latest simulation request of each lesson
  function setSimulation(id: string, state: SimulationState) {
    simulationsRef.current = { ...simulationsRef.current, [id]: state };
    setSimulations(simulationsRef.current);
  }
  const [toast, setToast] = useState<{ text: string; actionLabel?: string; action?: () => void } | null>(null);
  const toastTimer = useRef<number>();
  const [error, setError] = useState("");
  const [loaded, setLoaded] = useState(false); // nothing is saved before the user's data is read
  const [loadError, setLoadError] = useState("");
  const [syncStatus, setSyncStatus] = useState<SyncStatus>("saved");
  const syncRef = useRef<CloudSync | null>(null);
  const shownRef = useRef<AppData | null>(null); // the data as last saved, to tell what changed

  // Shows a complete set of data, e.g. the browser copy or the database copy.
  function show(data: AppData) {
    shownRef.current = data;
    setProfile(data.profile);
    setEncounters(data.encounters);
    setCategories(data.categories);
    setCards(data.cards);
    setCardStatus(data.cardStatus);
    setCardMarkedAt(data.cardMarkedAt);
    setReviewed(data.reviewed);
    setReviewedDate(data.reviewedDate || todayKey());
    setLoaded(true);
  }

  // The browser copy is shown at once; the database copy replaces it when it arrives, with the
  // changes not sent yet applied on top. A new account starts with the data this browser had
  // before accounts existed, or with the example encounter, and uploads it.
  useEffect(() => {
    const sync = new CloudSync(supabase, userId, setSyncStatus);
    syncRef.current = sync;
    let cancelled = false;
    const cached = sync.readCache();
    if (cached) show(cached);
    sync.loadRemote()
      .then((remote) => {
        if (cancelled) return;
        if (remote) {
          show(sync.withPendingChanges(remote, shownRef.current));
          void sync.flush();
          return;
        }
        let legacy: AppData | null = null;
        try {
          legacy = parseStoredData(localStorage.getItem(legacyStorageKey));
          localStorage.removeItem(legacyStorageKey);
        } catch {
          // no old data in this browser
        }
        // A brand-new account starts on the welcome screen, with the app's current language preselected.
        const data = shownRef.current ?? legacy ?? newAccountData(locales[locale].language);
        show(data);
        sync.writeCache(data);
        sync.trackAll(data);
        if (legacy) showToast(t("app.historyMoved"));
      })
      .catch((reason: unknown) => {
        if (cancelled) return;
        console.warn("Could not load the data from the database:", reason);
        // Offline with a browser copy: keep working, the changes are sent later.
        if (cached) setSyncStatus("offline");
        else setLoadError(t("app.loadFailed"));
      });
    return () => {
      cancelled = true;
      sync.stop();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [supabase, userId]);

  // Every change is kept in the browser at once and sent to the database shortly after.
  useEffect(() => {
    const sync = syncRef.current;
    if (!loaded || !sync) return;
    const data: AppData = { profile, encounters, categories, cards, cardStatus, cardMarkedAt, reviewed, reviewedDate };
    sync.writeCache(data);
    if (shownRef.current) sync.track(shownRef.current, data);
    shownRef.current = data;
  }, [loaded, profile, encounters, categories, cards, cardStatus, cardMarkedAt, reviewed, reviewedDate]);

  // The deck of lessons is kept in this browser.
  useEffect(() => {
    writeLessonStore(userId, lessonStore);
  }, [userId, lessonStore]);

  // The daily agent run, once per visit: the server lets it work only on the first visit of the day,
  // when it tidies the notebook and may plan lessons for the day.
  useEffect(() => {
    if (!loaded || profile.onboarded === false || dailyRun.current) return;
    dailyRun.current = askAgent({ kind: "daily", text: "The learner opened the app." }).then((result) => lessonsFromAgent(result));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [loaded, profile.onboarded]);

  // Daily minimum: when no lesson is waiting and none was prepared today, the AI prepares some by
  // itself, after the daily agent run, unless that run brought lessons already.
  useEffect(() => {
    if (!loaded || profile.onboarded === false || lessonStore.lessons.length > 0) return;
    const today = todayKey();
    if (lessonStore.preparedDate === today || autoPrepared.current === today) return;
    autoPrepared.current = today;
    void (dailyRun.current ?? Promise.resolve(0)).then((added) => {
      if (added === 0) void requestLessons("open");
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [loaded, profile.onboarded, lessonStore.lessons.length, lessonStore.preparedDate]);

  // Opening Learn shows every waiting lesson, which clears the dot on the Learn tab.
  useEffect(() => {
    if (screen === "learn" && lessonStore.lessons.some((lesson) => !lesson.seen)) {
      setLessonStore((store) => ({ ...store, lessons: store.lessons.map((lesson) => (lesson.seen ? lesson : { ...lesson, seen: true })) }));
    }
  }, [screen, lessonStore.lessons]);

  // The app speaks the learner's native language (English when the app is not translated into it).
  // setLocale also saves it on the device, so the next visit and the sign-in screen start in it.
  useEffect(() => {
    if (loaded) setLocale(localeForLanguage(profile.native));
  }, [loaded, profile.native, setLocale]);

  // Signing out sends what is still waiting, then removes this user's data from the browser.
  async function signOut() {
    const sync = syncRef.current;
    if (sync) {
      await sync.flush();
      if (sync.hasPendingChanges && !window.confirm(t("app.signOutUnsaved"))) return;
      sync.stop();
      sync.clearCache();
    }
    clearLessonStore(userId);
    await supabase.auth.signOut();
  }
  async function deleteAccount() {
    if (!window.confirm(t("app.deleteAccountConfirm"))) return;
    const response = await fetch("/api/account", { method: "DELETE" });
    if (!response.ok) {
      const result = await response.json().catch(() => ({})) as { error?: string };
      showToast(result.error ?? t("app.deleteAccountFailed"));
      return;
    }
    syncRef.current?.stop();
    syncRef.current?.clearCache();
    clearLessonStore(userId);
    await supabase.auth.signOut({ scope: "local" });
  }

  // Cards per day from the optional profile settings; 10 by default. Also the size of each new batch.
  const dailyGoal = dailyGoalOf(profile);

  function showToast(text: string, action?: { label: string; run: () => void }) {
    window.clearTimeout(toastTimer.current);
    setToast({ text, actionLabel: action?.label, action: action?.run });
    // A toast with an action stays long enough to be used.
    toastTimer.current = window.setTimeout(() => setToast(null), action ? 6000 : 2400);
  }
  // The profile is opened from the header (or the Translate top bar) and closed with ✕ back to that screen.
  function openProfile() {
    if (screen !== "profile") setProfileReturnScreen(screen);
    setScreen("profile");
  }
  function openEncounter(item: Encounter) {
    setActive(item);
    setScreen("translate");
  }
  // Removing an encounter also removes it from the material the Learn screen draws from.
  // The toast offers to put it back.
  function deleteEncounter(id: string) {
    const index = encounters.findIndex((item) => item.id === id);
    const removed = encounters[index];
    if (!removed) return;
    setEncounters((items) => items.filter((item) => item.id !== id));
    setActive((current) => (current?.id === id ? null : current));
    // Its memory goes too, once the time for undo is over (the toast stays 6 s).
    const forgetLater = window.setTimeout(() => {
      void forgetEncounter(id).catch((reason: unknown) => console.warn("The memory of the deleted translation stayed:", reason));
    }, 7000);
    showToast(t("toast.encounterDeleted"), {
      label: t("common.undo"),
      run: () => {
        window.clearTimeout(forgetLater);
        setEncounters((items) => {
          if (items.some((item) => item.id === removed.id)) return items;
          const restored = [...items];
          restored.splice(Math.min(index, restored.length), 0, removed);
          return restored;
        });
      }
    });
  }
  // History categories. An encounter without a category is uncategorized.
  function setEncounterCategory(id: string, category: string) {
    const value = category === uncategorized ? undefined : category;
    setEncounters((items) => items.map((item) => (item.id === id ? { ...item, category: value } : item)));
    setActive((current) => (current?.id === id ? { ...current, category: value } : current));
  }
  function createCategory(name: string) {
    setCategories((items) => (items.includes(name) ? items : [...items, name]));
  }
  // Deleting a category keeps its encounters, and they stay starred: they go back to the plain star.
  function deleteCategory(name: string) {
    setCategories((items) => items.filter((item) => item !== name));
    setEncounters((items) => items.map((item) => (item.category === name ? { ...item, category: favoritesCategory } : item)));
    showToast(t("toast.categoryDeleted", { name }));
  }
  // A Talk conversation is saved after every line: the first time as a new encounter, then as an
  // update that keeps what the learner added (questions, category).
  function saveDialogue(encounter: Encounter) {
    if (!encounters.some((item) => item.id === encounter.id)) logActivity("talk", `Started a Talk conversation ${quoted(encounter.title)}`);
    setEncounters((items) => {
      const existing = items.find((item) => item.id === encounter.id);
      if (!existing) return [encounter, ...items];
      return items.map((item) => (item.id === encounter.id ? { ...encounter, messages: item.messages, category: item.category } : item));
    });
  }
  function openEncounterById(id: string) {
    const item = encounters.find((encounter) => encounter.id === id);
    if (item) openEncounter(item);
  }
  // Every card the learner already has, with what it means and how it is going, so the AI can
  // extend what they know instead of repeating it and can revisit the ones marked "Again".
  function learnedCards() {
    return cards.map((card) => ({ target: card.target, meaning: card.meaning, context: card.context, status: cardStatus[card.id] }));
  }
  // Asks the API for a new batch of cards built from the profile and the saved encounters.
  // New cards are added to the existing ones, so the cards already practised stay in the lists.
  async function generateCards() {
    setLearnLoading(true);
    setLearnError("");
    try {
      const result = await requestAI<LearnResult>({
        action: "learn",
        profile,
        count: dailyGoal,
        learned: learnedCards(),
        // The saved translations, newest first: the source of the vocabulary and situations.
        history: historyForAI(encounters)
      });
      setCards((items) => {
        const known = new Set(items.map((card) => card.target));
        const added = result.cards
          .filter((card) => !known.has(card.target))
          .map((card, index) => ({ ...card, id: `${Date.now()}-${index}` }));
        return added.length > 0 ? [...items, ...added] : items;
      });
    } catch (reason: unknown) {
      setLearnError(reason instanceof Error ? reason.message : t("errors.aiFailed"));
    } finally {
      setLearnLoading(false);
    }
  }
  // One agent run (app/api/agent), after the previous one and after the activity it should see is
  // saved. Null when it could not run; the caller then falls back to the plain lesson request.
  function askAgent(trigger: AgentTrigger): Promise<AgentResponse | null> {
    const run = agentQueue.current.then(async () => {
      try {
        await activitySettled();
        const result = await requestAgent({ trigger, profile, lessonSlots: maxLessons - lessonsRef.current.length, today: todayKey() });
        if (process.env.NODE_ENV !== "production") {
          // Every run, also one that was skipped (the daily run done already, a translation stopped by moderation).
          console.info(`[agent] ${trigger.kind}: ${result.summary}`, result.trace ?? []);
          setAgentRuns((runs) => [{ at: Date.now(), trigger: trigger.kind, summary: result.summary, steps: result.trace ?? [] }, ...runs].slice(0, 5));
        }
        return result;
      } catch (reason: unknown) {
        console.warn("Agent run failed:", reason);
        return null;
      }
    });
    agentQueue.current = run;
    return run;
  }
  // The lessons the agent planned, written by the "lessons" action; how many were added.
  async function lessonsFromAgent(result: AgentResponse | null, encounter?: Encounter) {
    if (!result || result.lessons.length === 0) return 0;
    return requestLessons("plan", { plans: result.lessons, encounter });
  }
  // Asks the AI for lessons for the free places in the deck. After a new encounter (passed in, as
  // the state may not have it yet) the AI decides itself whether it is worth a lesson, and the
  // request runs in the background: no spinner, no error on screen, a toast when a lesson arrives.
  async function requestLessons(trigger: LessonTrigger, options: { wish?: string; encounter?: Encounter; plans?: LessonPlan[] } = {}): Promise<number> {
    const waiting = lessonsRef.current;
    const free = maxLessons - waiting.length;
    if (free <= 0 || lessonsBusy.current) return 0;
    lessonsBusy.current = true;
    // Lessons the learner did not ask for come in the background: no spinner, no error on screen.
    const quiet = trigger === "encounter" || trigger === "plan";
    if (!quiet) {
      setLessonsLoading(true);
      setLessonsError("");
    }
    const { encounter } = options;
    try {
      const material = encounter ? [encounter, ...encounters.filter((item) => item.id !== encounter.id)] : encounters;
      const result = await requestAI<LessonsResult>({
        action: "lessons",
        trigger,
        max: free,
        wish: options.wish?.trim() || undefined,
        newEncounterId: encounter?.id,
        plans: options.plans,
        waiting: waiting.map((lesson) => ({ title: plainLessonTitle(lesson.title), source: lesson.source, phrases: lesson.phrases.map((phrase) => phrase.target) })),
        dismissed: dismissedRef.current,
        learned: learnedCards(),
        history: historyForAI(material),
        profile,
        context: { localTime: localTimeNow() }
      });
      const now = Date.now();
      const onLearn = screenRef.current === "learn";
      const added: Lesson[] = result.lessons.map((lesson, index) => ({
        id: `${now}-${index}`,
        createdAt: now,
        title: lesson.title,
        emoji: lesson.emoji,
        source: lesson.source,
        encounterId: lesson.encounterId || undefined,
        phrases: lesson.phrases,
        seen: onLearn
      }));
      setLessonStore((store) => ({
        ...store,
        // A new encounter that was not worth a lesson does not count as today's lessons.
        preparedDate: added.length > 0 || trigger === "open" ? todayKey() : store.preparedDate,
        // A lesson that just arrived goes on top of the deck.
        lessons: [...added, ...store.lessons].slice(0, maxLessons)
      }));
      if (trigger === "request" && added.length === 0) setLessonsError(t("lessons.none"));
      const [arrived] = added;
      if (quiet && arrived && !onLearn) {
        showToast(`${arrived.emoji} ${t("lessons.arrived", { title: plainLessonTitle(arrived.title) })}`, { label: t("lessons.open"), run: () => setScreen("learn") });
      }
      return added.length;
    } catch (reason: unknown) {
      if (quiet) console.warn("Could not prepare a lesson:", reason);
      else setLessonsError(reason instanceof Error ? reason.message : t("errors.aiFailed"));
      return 0;
    } finally {
      lessonsBusy.current = false;
      if (!quiet) setLessonsLoading(false);
    }
  }
  // Asks the AI for the warm-up of a lesson, unless it is ready or on its way (or `again`, after an error).
  async function prepareWarmup(lesson: Lesson, again = false) {
    const practice = practiceOf(profile);
    // The warm-up is turned off in the settings: nothing to prepare.
    if (practice.warmupGames === 0) return;
    const known = warmupsRef.current[lesson.id];
    if (known && (known.status !== "error" || !again)) return;
    const round = practiceRound.current;
    setWarmup(lesson.id, { status: "loading" });
    // The games that are on and can be played (all playable ones if none is on), shuffled: the
    // first warmupGames of them are played, and a later one stands in for one that cannot be.
    const on = practice.games.filter(isPlayableGame);
    const offered: MiniGame[] = on.length > 0 ? on : [...playableGames];
    try {
      const result = await requestAI<WarmupResult>({
        action: "warmup",
        lesson: { title: plainLessonTitle(lesson.title), phrases: lesson.phrases },
        learned: learnedCards(),
        games: shuffled(offered),
        count: practice.warmupGames,
        profile
      });
      // The older phrases the AI brought back, with what the learner's cards say about them.
      const review = result.review.flatMap((target) => {
        const card = cards.find((item) => item.target === target);
        return card ? [{ target: card.target, meaning: card.meaning, pronunciation: card.pronunciation, isNew: false }] : [];
      });
      const phrases = [...lesson.phrases.map((phrase) => ({ ...phrase, isNew: true })), ...review];
      if (round === practiceRound.current) setWarmup(lesson.id, { status: "ready", plan: { games: result.games, phrases, builds: result.builds } });
    } catch (reason: unknown) {
      if (round === practiceRound.current) setWarmup(lesson.id, { status: "error", error: reason instanceof Error ? reason.message : t("errors.aiFailed") });
    }
  }
  // Asks the AI for the simulation of a lesson, unless it is ready or on its way (or `again`, after
  // an error). Without `chosen` the kind is automatic: by where the lesson comes from (photo →
  // document, text or talk → conversation), or else chosen by the AI. `chosen` is the kind the learner
  // picked on the lesson's screen: a simulation of the other kind is dropped and asked for again.
  async function prepareSimulation(lesson: Lesson, again = false, chosen?: SimulationKind) {
    const known = simulationsRef.current[lesson.id];
    const knownKind = known?.status === "ready" ? known.simulation.kind : known?.kind;
    if (chosen) {
      if (known && known.status !== "error" && knownKind === chosen) return;
    } else if (known && (known.status !== "error" || !again)) {
      return;
    }
    // Always a concrete kind, so the lesson's screen shows it selected at once: without an encounter
    // (a review or stay lesson) the automatic kind is a conversation.
    const kind = chosen ?? knownKind ?? simulationKindFor(encounters.find((item) => item.id === lesson.encounterId)) ?? "conversation";
    const request = (simulationRequests.current[lesson.id] ?? 0) + 1;
    simulationRequests.current[lesson.id] = request;
    // Only the latest request of the lesson counts: an answer for a kind switched away from is ignored.
    const current = () => simulationRequests.current[lesson.id] === request;
    setSimulation(lesson.id, { status: "loading", kind });
    try {
      const simulation = await requestAI<SimulationResult>({ action: "simulation", lesson: { title: plainLessonTitle(lesson.title), phrases: lesson.phrases }, kind, profile });
      if (current()) setSimulation(lesson.id, { status: "ready", simulation });
    } catch (reason: unknown) {
      if (current()) setSimulation(lesson.id, { status: "error", error: reason instanceof Error ? reason.message : t("errors.aiFailed"), kind });
    }
  }
  // Removing a lesson remembers it (with a reason, if the learner gives one), so the AI does not
  // suggest it again. Returns the time it was removed, which identifies it for undo and the reason.
  function dismissLesson(lesson: Lesson) {
    const at = Date.now();
    setLessonStore((store) => ({
      ...store,
      lessons: store.lessons.filter((item) => item.id !== lesson.id),
      dismissed: [{ title: plainLessonTitle(lesson.title), at }, ...store.dismissed].slice(0, maxDismissed)
    }));
    return at;
  }
  function restoreLesson(lesson: Lesson, index: number, at: number) {
    setLessonStore((store) => {
      if (store.lessons.some((item) => item.id === lesson.id)) return store;
      const lessons = [...store.lessons];
      lessons.splice(Math.min(index, lessons.length), 0, lesson);
      return { ...store, lessons: lessons.slice(0, maxLessons), dismissed: store.dismissed.filter((item) => item.at !== at) };
    });
  }
  function setDismissReason(at: number, reason: DismissReason) {
    setLessonStore((store) => ({ ...store, dismissed: store.dismissed.map((item) => (item.at === at ? { ...item, reason } : item)) }));
  }
  // Marking a card also counts it towards today's practice goal.
  function markCard(id: string, status: CardStatus) {
    setCardStatus((current) => ({ ...current, [id]: status }));
    setCardMarkedAt((current) => ({ ...current, [id]: Date.now() }));
    const today = todayKey();
    setReviewed((count) => (reviewedDate === today ? count : 0) + 1);
    setReviewedDate(today);
  }
  // A finished lesson puts its phrases into My phrases. Each one the warm-up tested and the learner
  // got right at the first try is marked Got it; every other one (missed, not tested, or no warm-up)
  // is marked Again, to review. A phrase already in My phrases is not added twice: if the warm-up
  // tested it, its mark is updated instead (this also covers the older phrases a warm-up reviews).
  // These marks do not count toward today's practice, which counts cards marked in My phrases.
  function addLessonPhrases(lesson: Lesson, warmup?: WarmupOutcome) {
    const practised = new Set(warmup?.practised ?? []);
    const missed = new Set(warmup?.missed ?? []);
    const statusOf = (target: string): CardStatus => (practised.has(target) && !missed.has(target) ? "got-it" : "again");
    const now = Date.now();
    const byTarget = new Map(cards.map((card) => [card.target, card]));
    const added: Phrase[] = [];
    const marks: Record<string, CardStatus> = {};
    lesson.phrases.forEach((phrase, index) => {
      const existing = byTarget.get(phrase.target);
      if (existing) {
        if (practised.has(phrase.target)) marks[existing.id] = statusOf(phrase.target);
        return;
      }
      const card: Phrase = { id: `${now}-${index}`, target: phrase.target, meaning: phrase.meaning, pronunciation: phrase.pronunciation, context: plainLessonTitle(lesson.title) };
      byTarget.set(card.target, card);
      added.push(card);
      marks[card.id] = statusOf(phrase.target);
    });
    // Older phrases the warm-up reviewed, which are not phrases of this lesson.
    for (const target of Array.from(practised)) {
      const existing = byTarget.get(target);
      if (existing && !(existing.id in marks)) marks[existing.id] = statusOf(target);
    }
    if (added.length > 0) setCards((items) => [...items, ...added.filter((card) => !items.some((item) => item.target === card.target))]);
    if (Object.keys(marks).length === 0) return;
    setCardStatus((current) => ({ ...current, ...marks }));
    setCardMarkedAt((current) => ({ ...current, ...Object.fromEntries(Object.keys(marks).map((id) => [id, now])) }));
  }
  function deleteCard(id: string) {
    setCards((items) => items.filter((card) => card.id !== id));
    setCardStatus((current) => {
      const next = { ...current };
      delete next[id];
      return next;
    });
    setCardMarkedAt((current) => {
      const next = { ...current };
      delete next[id];
      return next;
    });
    showToast(t("toast.cardDeleted"));
  }
  // Moving a card between the two lists is not a practice round, so the daily count stays the same.
  function moveCard(id: string, status: CardStatus) {
    setCardStatus((current) => ({ ...current, [id]: status }));
    setCardMarkedAt((current) => ({ ...current, [id]: Date.now() }));
  }
  function startNewTranslation() {
    streamingRef.current = "";
    setActive(null);
    setInput("");
    setQuestion("");
    setError("");
    setScreen("translate");
  }
  // Translates the typed text, or the photos when given (JPEG data URLs from the camera or gallery),
  // which become one page each. The photos are uploaded to the user's storage first: the AI route
  // reads them from there, and the encounter keeps them.
  async function createTranslation(photos: string[] = []) {
    if (photos.length === 0 && !input.trim()) return;
    setLoading(true);
    setError("");
    const uploaded: string[] = [];
    try {
      const paths = await Promise.all(photos.map(async (photo) => {
        const path = await uploadPhoto(supabase, userId, photo);
        uploaded.push(path);
        return path;
      }));
      // Small previews are kept with the pages for the lists and tabs; the full photos stay in storage.
      const thumbnails = await Promise.all(photos.map(makeThumbnail));
      const id = `${Date.now()}`;
      streamingRef.current = id;
      // The encounter on screen while the text comes in: its pages fill piece by piece. It is saved
      // only when the translation is complete.
      let draft: Encounter = {
        id,
        createdAt: Date.now(),
        title: "",
        situation: "",
        helpMode: scenario,
        languages: languagePair,
        pages: Array.from({ length: Math.max(1, photos.length) }, (_, index) => ({ original: "", translation: "", pieces: [], thumbnail: thumbnails[index] || undefined, photo: paths[index] })),
        whatToDo: "",
        messages: []
      };
      // Shown while the learner stays with it; another encounter they opened meanwhile stays open.
      const showDraft = () => {
        setStreamingId(id);
        setActive((current) => (streamingRef.current === id && (!current || current.id === id) ? draft : current));
      };
      const updatePage = (page: number, change: (current: EncounterPage) => EncounterPage) => {
        draft = { ...draft, pages: draft.pages.map((item, index) => (index === page ? change(item) : item)) };
      };
      let result: TranslationResult | null = null;
      await streamAI<TranslateStreamEvent>({
        action: "translate",
        input: paths.length > 0 ? { images: paths } : { text: input.trim() },
        // The help mode and, for the custom mode, the learner's own instruction.
        help: { mode: scenario, instruction: scenario === "Custom prompt" ? customPrompt : undefined },
        languages: languagePair,
        profile,
        // Local date and time, so the AI can take the time of day into account (e.g. breakfast, closing time).
        context: { localTime: localTimeNow() }
      }, (event) => {
        if (event.type === "head") {
          // With several photos the title for all of them comes at the end.
          if (draft.pages.length === 1) draft = { ...draft, title: event.title, situation: event.situation };
          updatePage(event.page, (page) => ({ ...page, layout: event.layout || undefined }));
          showDraft();
        } else if (event.type === "piece") {
          updatePage(event.page, (page) => ({ ...page, pieces: [...(page.pieces ?? []), event.piece] }));
          showDraft();
        } else if (event.type === "done") {
          result = event.result;
        }
      });
      const finished = result as TranslationResult | null;
      if (!finished) throw new Error(t("errors.aiFailed"));
      const pages = draft.pages.map((page, index) => {
        const done = finished.pages[index] ?? { original: "", translation: "" };
        return {
          ...page,
          original: done.original || (photos.length > 0 ? t("result.noReadableText") : input.trim()),
          translation: done.translation,
          layout: done.layout || undefined,
          pieces: done.pieces ?? []
        };
      });
      const created: Encounter = { ...draft, title: finished.title, situation: finished.situation, pages, whatToDo: finished.whatToDo };
      setEncounters((items) => [created, ...items]);
      setActive((current) => (streamingRef.current === id && (!current || current.id === id) ? created : current));
      if (streamingRef.current === id) {
        setInput("");
        streamingRef.current = "";
      }
      setStreamingId("");
      // In the background: the translation is remembered (no model runs for it) and logged for the
      // agent's next run, and the lessons request decides whether it is worth a lesson. A
      // translation that moderation kept from the memory (skipped) gets neither.
      void askAgent({ kind: "encounter", encounterId: created.id, text: encounterFact(created) }).then((agent) => {
        if (agent?.skipped) return 0;
        logActivity("translate", `Translated ${photos.length > 0 ? `${photos.length} photo${photos.length > 1 ? "s" : ""}` : "a text"}: ${quoted(finished.title)}, ${finished.situation}`);
        return requestLessons("encounter", { encounter: created });
      });
    } catch (reason: unknown) {
      void deletePhotos(supabase, uploaded).catch(() => undefined);
      // A translation that failed halfway leaves the screen it was shown on.
      const failed = streamingRef.current;
      streamingRef.current = "";
      setStreamingId("");
      if (failed) setActive((current) => (current?.id === failed ? null : current));
      setError(reason instanceof Error ? reason.message : t("errors.aiFailed"));
    } finally {
      setLoading(false);
    }
  }
  // A question about the open encounter, typed or dictated, optionally with a photo.
  async function askFollowUp(photo?: string) {
    if (!active || (!question.trim() && !photo)) return;
    const asked = question.trim();
    setQuestion("");
    setError("");
    let path = "";
    try {
      if (photo) path = await uploadPhoto(supabase, userId, photo);
      const { languages, title, situation, whatToDo, messages } = active;
      // The answer streams in: it is shown under the question while it is being written.
      let answer = "";
      await streamAI<AnswerStreamEvent>({
        action: "followUp",
        question: asked || "What is in this photo, and what does it mean for me here?",
        image: path || undefined,
        // Without photo previews: the model needs the texts only.
        encounter: { languages, title, situation, whatToDo, messages: messages.map(({ role, text }) => ({ role, text })), pages: active.pages.map(({ original, translation }) => ({ original, translation })) },
        profile
      }, (event) => {
        if (event.type === "delta") {
          answer += event.text;
          setAnswerDraft(answer);
        }
      });
      if (!answer.trim()) throw new Error(t("errors.aiFailed"));
      const thumbnail = photo ? await makeThumbnail(photo) : "";
      const updated = { ...active, messages: [...active.messages, { role: "user" as const, text: asked, image: thumbnail || undefined, photo: path || undefined }, { role: "ai" as const, text: answer.trim() }] };
      setActive(updated);
      setEncounters((items) => items.map((item) => item.id === updated.id ? updated : item));
      logActivity("translate", `Asked about ${quoted(title)}: ${quoted(asked || "(a photo)", 200)}`);
    } catch (reason: unknown) {
      if (path) void deletePhotos(supabase, [path]).catch(() => undefined);
      setQuestion(asked);
      setError(reason instanceof Error ? reason.message : t("errors.aiFailed"));
    } finally {
      setAnswerDraft("");
    }
  }

  if (loadError) {
    return <Shell><div className="error-banner">{loadError}</div><button className="primary-button" type="button" onClick={() => window.location.reload()}>{t("common.tryAgain")}<span aria-hidden="true">↻</span></button></Shell>;
  }
  if (!loaded) return <Shell><p className="loading-note">{t("app.loadingData")}</p></Shell>;

  // A dot on the Learn tab while a lesson the learner has not seen yet is waiting.
  const newLessons = screen !== "learn" && lessonStore.lessons.some((lesson) => !lesson.seen);

  // First sign-in: the native language first (it switches the app's language), then the profile.
  // The open flag is saved with the profile, so leaving halfway shows the welcome screen again.
  if (profile.onboarded === false) {
    return (
      <Shell>
        <Welcome
          native={profile.native}
          onChoose={(native) => setProfile((current) => withNative(current, native))}
          onContinue={() => {
            setProfile((current) => ({ ...current, onboarded: true }));
            setProfileReturnScreen("translate");
            setScreen("profile");
          }}
        />
      </Shell>
    );
  }

  return (
    <main className="app-shell">
      <div className={`phone-frame ${focusMode && screen === "learn" ? "focus" : ""}`}>
        <header className="topbar">
          <button className="brand" onClick={startNewTranslation} aria-label={t("nav.newTranslation")}>{t("app.name")}</button>
          {screen === "profile"
            ? <button className="profile-button" type="button" aria-label={t("nav.closeProfile")} onClick={() => setScreen(profileReturnScreen)}><CloseIcon size={20} /></button>
            : <button className="profile-button" type="button" aria-label={t("nav.openProfile")} onClick={openProfile}><ProfileIcon size={20} /></button>}
        </header>

        <div className="content">
          {screen === "translate" && <Translate active={active} streaming={Boolean(active && streamingId === active.id)} answerDraft={answerDraft} input={input} setInput={setInput} scenario={scenario} setScenario={setScenario} customPrompt={customPrompt} setCustomPrompt={setCustomPrompt} languagePair={languagePair} setLanguagePair={setChosenLanguagePair} loading={loading} onCreate={createTranslation} question={question} setQuestion={setQuestion} onAsk={askFollowUp} onBack={() => setScreen("history")} onToggleSaved={(id, saved) => setEncounterCategory(id, saved ? favoritesCategory : uncategorized)} error={error} profile={profile} onOpenProfile={openProfile} onOpenLearn={() => setScreen("learn")} newLessons={newLessons} onSaveDialogue={saveDialogue} onOpenEncounter={openEncounterById} onSavePrompts={(prompts) => setProfile((current) => ({ ...current, prompts }))} />}
          {screen === "history" && <History encounters={encounters} categories={categories} onOpen={openEncounter} onDelete={deleteEncounter} onSetCategory={setEncounterCategory} onCreateCategory={createCategory} onDeleteCategory={deleteCategory} />}
          {screen === "learn" && (
            <Learn
              lessons={lessonStore.lessons}
              lessonsLoading={lessonsLoading}
              lessonsError={lessonsError}
              learningLanguage={profile.learning}
              onRequestLesson={(wish) => {
                // Logged only after it worked, so a wish that moderation stopped never reaches the agent.
                void requestLessons("request", { wish }).then((added) => {
                  if (added > 0) logActivity("wish", `Asked for a lesson: ${quoted(wish, 200)}`);
                });
              }}
              onDismissLesson={dismissLesson}
              onLessonDone={(lesson, warmup) => {
                addLessonPhrases(lesson, warmup);
                void askAgent({ kind: "lessonDone", text: `Lesson "${plainLessonTitle(lesson.title)}" finished`, ...(lesson.encounterId ? { encounterId: lesson.encounterId } : {}) })
                  .then((result) => lessonsFromAgent(result));
              }}
              onRestoreLesson={restoreLesson}
              onDismissReason={setDismissReason}
              warmups={warmups}
              onPrepareWarmup={prepareWarmup}
              simulations={simulations}
              level={profile.level}
              onPrepareSimulation={prepareSimulation}
              practice={practiceOf(profile)}
              onPracticeChange={changePractice}
              onFocusMode={setFocusMode}
              onAskTutor={async (request) => {
                const { answer } = await requestAI<FollowUpResult>({ action: "tutor", ...request, profile });
                logActivity("tutor", `Asked the helper (${request.kind}) about ${quoted(request.task.phrase || request.task.goal || request.lessonTitle)}${request.question ? `: ${quoted(request.question, 200)}` : ""}`);
                return answer;
              }}
              onCheckSpeech={(request) => requestAI<PronunciationResult>({ action: "pronunciation", ...request, profile })}
              phrases={{ cards, status: cardStatus, markedAt: cardMarkedAt, goal: dailyGoal, reviewed, encounterCount: encounters.length, loading: learnLoading, error: learnError, onGenerate: generateCards, onMark: markCard, onMove: moveCard, onDelete: deleteCard }}
            />
          )}
          {screen === "profile" && <ProfileScreen profile={profile} setProfile={setProfile} account={{ email, syncStatus, onSignOut: signOut, onDeleteAccount: deleteAccount }} agentRuns={agentRuns} />}
        </div>

        <nav className="bottom-nav" aria-label={t("nav.main")}>
          {/* On the camera screen this bar is hidden; TranslateHome shows its own copy with the shutter in the middle. */}
          <NavButton className="nav-saved" icon={<BookmarkIcon size={26} />} label={t("nav.saved")} active={screen === "history"} onClick={() => setScreen("history")} />
          <button className={`nav-center ${screen === "translate" ? "active" : ""}`} type="button" onClick={startNewTranslation}>
            <span className="nav-center-circle"><TranslateIcon size={30} /></span>
            <span className="nav-center-label">{t("nav.translate")}</span>
          </button>
          <NavButton className="nav-learn" icon={<LearnIcon size={26} />} label={t("nav.learn")} active={screen === "learn"} onClick={() => setScreen("learn")} dot={newLessons ? t("lessons.newBadge") : undefined} />
        </nav>
        {toast && (
          <div className="toast" role="status">
            <span>{toast.text}</span>
            {toast.action && (
              <button className="toast-action" type="button" onClick={() => { window.clearTimeout(toastTimer.current); setToast(null); toast.action?.(); }}>
                {toast.actionLabel}
              </button>
            )}
          </div>
        )}
      </div>
    </main>
  );
}

// `dot` (its text is read by screen readers) marks something new on that screen.
function NavButton({ className, icon, label, active, onClick, dot }: { className: string; icon: React.ReactNode; label: string; active: boolean; onClick: () => void; dot?: string }) {
  return <button className={`nav-button ${className} ${active ? "active" : ""}`} onClick={onClick}><span>{icon}{dot && <i className="nav-dot" role="img" aria-label={dot} />}</span>{label}</button>;
}
function Translate({ active, streaming, answerDraft, input, setInput, scenario, setScenario, customPrompt, setCustomPrompt, languagePair, setLanguagePair, loading, onCreate, question, setQuestion, onAsk, onBack, onToggleSaved, error, profile, onOpenProfile, onOpenLearn, newLessons, onSaveDialogue, onOpenEncounter, onSavePrompts }: { active: Encounter | null; streaming: boolean; answerDraft: string; input: string; setInput: (value: string) => void; scenario: Scenario; setScenario: (value: Scenario) => void; customPrompt: string; setCustomPrompt: (value: string) => void; languagePair: LanguagePair; setLanguagePair: (value: LanguagePair | null) => void; loading: boolean; onCreate: (photos?: string[]) => void; question: string; setQuestion: (value: string) => void; onAsk: (photo?: string) => Promise<void>; onBack: () => void; onToggleSaved: (id: string, saved: boolean) => void; error: string; profile: Profile; onOpenProfile: () => void; onOpenLearn: () => void; newLessons: boolean; onSaveDialogue: (encounter: Encounter) => void; onOpenEncounter: (id: string) => void; onSavePrompts: (prompts: SavedPrompt[]) => void }) {
  if (!active) return <TranslateHome scenario={scenario} setScenario={setScenario} customPrompt={customPrompt} setCustomPrompt={setCustomPrompt} languagePair={languagePair} setLanguagePair={setLanguagePair} loading={loading} onCreate={onCreate} error={error} profile={profile} onOpenProfile={onOpenProfile} onOpenSaved={onBack} onOpenLearn={onOpenLearn} newLessons={newLessons} onSaveDialogue={onSaveDialogue} onOpenEncounter={onOpenEncounter} onSavePrompts={onSavePrompts} />;
  return <TranslateResult key={active.id} active={active} streaming={streaming} answerDraft={answerDraft} question={question} setQuestion={setQuestion} onAsk={onAsk} onBack={onBack} onToggleSaved={(saved) => onToggleSaved(active.id, saved)} error={error} nativeLanguage={profile.native} learningLanguage={profile.learning} />;
}
