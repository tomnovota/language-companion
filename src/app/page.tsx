"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import type { SupabaseClient, User } from "@supabase/supabase-js";
import { requestAI } from "./client";
import { History } from "./components/History";
import { BookmarkIcon, CameraIcon, CardsIcon, CloseIcon, ProfileIcon } from "./components/Icons";
import { Learn } from "./components/Learn";
import { Login } from "./components/Login";
import { ProfileScreen } from "./components/ProfileScreen";
import { TranslateHome } from "./components/TranslateHome";
import { TranslateResult } from "./components/TranslateResult";
import { makeThumbnail } from "./photos";
import { defaultData, initialProfile, legacyStorageKey, parseStoredData, todayKey, type AppData } from "./state";
import { getSupabase } from "./supabaseClient";
import { CloudSync, deletePhotos, uploadPhoto, type SyncStatus } from "./sync";
import {
  dailyGoalOf,
  joinPages,
  uncategorized,
  maxHistoryEntries,
  type CardStatus,
  type Encounter,
  type FollowUpResult,
  type LanguagePair,
  type LearnResult,
  type Phrase,
  type Profile,
  type Scenario,
  type TranslationResult
} from "./contract";

// The screens of the app. The AI contract (profile, encounter, card, request and result shapes)
// lives in app/contract.ts, so the request builders below use the same types as the route.
type Screen = "translate" | "history" | "learn" | "profile";

// The app frame around every screen, also around sign-in and loading.
function Shell({ children }: { children: ReactNode }) {
  return (
    <main className="app-shell">
      <div className="phone-frame">
        <header className="topbar"><span className="brand">Language Companion</span></header>
        <div className="content">{children}</div>
      </div>
    </main>
  );
}

// Signs the learner in before anything else: the app is only for signed-in users, whose data
// lives in their account. The app is mounted per user, so signing out clears everything.
export default function Page() {
  const [supabase, setSupabase] = useState<SupabaseClient | null>(null);
  const [setupError, setSetupError] = useState("");
  const [user, setUser] = useState<User | null | undefined>(undefined); // undefined = not known yet

  useEffect(() => {
    let client: SupabaseClient;
    try {
      client = getSupabase();
    } catch (reason: unknown) {
      setSetupError(reason instanceof Error ? reason.message : "Supabase is not configured.");
      return;
    }
    setSupabase(client);
    void client.auth.getSession().then(({ data }) => setUser(data.session?.user ?? null));
    const { data: { subscription } } = client.auth.onAuthStateChange((_event, session) => setUser(session?.user ?? null));
    return () => subscription.unsubscribe();
  }, []);

  if (setupError) return <Shell><div className="error-banner">{setupError}</div></Shell>;
  if (!supabase || user === undefined) return <Shell><p className="loading-note">Loading…</p></Shell>;
  if (!user) return <Shell><Login supabase={supabase} /></Shell>;
  return <CompanionApp key={user.id} supabase={supabase} userId={user.id} email={user.email ?? ""} />;
}

function CompanionApp({ supabase, userId, email }: { supabase: SupabaseClient; userId: string; email: string }) {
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
  // Learn screen: generated cards, the mark of each card, and today's practice count.
  const [cards, setCards] = useState<Phrase[]>([]);
  const [cardStatus, setCardStatus] = useState<Record<string, CardStatus>>({});
  const [cardMarkedAt, setCardMarkedAt] = useState<Record<string, number>>({}); // when each card was last marked
  const [reviewed, setReviewed] = useState(0);
  const [reviewedDate, setReviewedDate] = useState("");
  const [learnLoading, setLearnLoading] = useState(false);
  const [learnError, setLearnError] = useState("");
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
        const data = shownRef.current ?? legacy ?? defaultData();
        show(data);
        sync.writeCache(data);
        sync.trackAll(data);
        if (legacy) showToast("Your saved history was moved to your account");
      })
      .catch((reason: unknown) => {
        if (cancelled) return;
        console.warn("Could not load the data from the database:", reason);
        // Offline with a browser copy: keep working, the changes are sent later.
        if (cached) setSyncStatus("offline");
        else setLoadError("Your data could not be loaded. Please check your connection and try again.");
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

  // Signing out sends what is still waiting, then removes this user's data from the browser.
  async function signOut() {
    const sync = syncRef.current;
    if (sync) {
      await sync.flush();
      if (sync.hasPendingChanges && !window.confirm("Some changes could not be saved to your account yet (no connection?). Sign out anyway and lose them?")) return;
      sync.stop();
      sync.clearCache();
    }
    await supabase.auth.signOut();
  }
  async function deleteAccount() {
    if (!window.confirm("Delete your account? All your encounters, photos, cards and settings will be removed permanently.")) return;
    const response = await fetch("/api/account", { method: "DELETE" });
    if (!response.ok) {
      const result = await response.json().catch(() => ({})) as { error?: string };
      showToast(result.error ?? "The account could not be deleted.");
      return;
    }
    syncRef.current?.stop();
    syncRef.current?.clearCache();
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
    showToast("Encounter deleted", {
      label: "Undo",
      run: () => setEncounters((items) => {
        if (items.some((item) => item.id === removed.id)) return items;
        const restored = [...items];
        restored.splice(Math.min(index, restored.length), 0, removed);
        return restored;
      })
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
  // Deleting a category keeps its encounters: they become uncategorized.
  function deleteCategory(name: string) {
    setCategories((items) => items.filter((item) => item !== name));
    setEncounters((items) => items.map((item) => (item.category === name ? { ...item, category: undefined } : item)));
    showToast(`Category “${name}” deleted`);
  }
  // A Talk conversation is saved after every line: the first time as a new encounter, then as an
  // update that keeps what the learner added (questions, category).
  function saveDialogue(encounter: Encounter) {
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
        // Every card the learner already has, with what it means and how it is going, so the AI
        // can extend the deck instead of repeating it and can revisit the ones marked "Again".
        learned: cards.map((card) => ({ target: card.target, meaning: card.meaning, context: card.context, status: cardStatus[card.id] })),
        // The saved translations, newest first: the source of the vocabulary and situations.
        history: encounters.slice(0, maxHistoryEntries).map((item) => ({
          savedAt: new Date(item.createdAt).toISOString(),
          title: item.title,
          situation: item.situation,
          original: joinPages(item.pages, "original"),
          translation: joinPages(item.pages, "translation"),
          questions: item.messages.filter((message) => message.role === "user").map((message) => message.text)
        }))
      });
      setCards((items) => {
        const known = new Set(items.map((card) => card.target));
        const added = result.cards
          .filter((card) => !known.has(card.target))
          .map((card, index) => ({ ...card, id: `${Date.now()}-${index}` }));
        return added.length > 0 ? [...items, ...added] : items;
      });
    } catch (reason: unknown) {
      setLearnError(reason instanceof Error ? reason.message : "The AI request failed.");
    } finally {
      setLearnLoading(false);
    }
  }
  // Marking a card also counts it towards today's practice goal.
  function markCard(id: string, status: CardStatus) {
    setCardStatus((current) => ({ ...current, [id]: status }));
    setCardMarkedAt((current) => ({ ...current, [id]: Date.now() }));
    const today = todayKey();
    setReviewed((count) => (reviewedDate === today ? count : 0) + 1);
    setReviewedDate(today);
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
    showToast("Card deleted");
  }
  // Moving a card between the two lists is not a practice round, so the daily count stays the same.
  function moveCard(id: string, status: CardStatus) {
    setCardStatus((current) => ({ ...current, [id]: status }));
    setCardMarkedAt((current) => ({ ...current, [id]: Date.now() }));
  }
  function startNewTranslation() {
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
      const result = await requestAI<TranslationResult>({
        action: "translate",
        input: paths.length > 0 ? { images: paths } : { text: input.trim() },
        // The help mode and, for the custom mode, the learner's own instruction.
        help: { mode: scenario, instruction: scenario === "Custom prompt" ? customPrompt : undefined },
        languages: languagePair,
        profile,
        // Local date and time, so the AI can take the time of day into account (e.g. breakfast, closing time).
        context: { localTime: new Date().toLocaleString("en-GB", { weekday: "long", day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" }) }
      });
      // Small previews are kept with the pages for the lists and tabs; the full photos stay in storage.
      const thumbnails = await Promise.all(photos.map(makeThumbnail));
      const pages = (photos.length > 0 ? photos.map((_, index) => result.pages[index] ?? { original: "", translation: "" }) : result.pages.slice(0, 1))
        .map((page, index) => ({
          original: page.original || (photos.length > 0 ? "No readable text was found in the photo." : input.trim()),
          translation: page.translation,
          thumbnail: thumbnails[index] || undefined,
          photo: paths[index]
        }));
      const created: Encounter = {
        id: `${Date.now()}`,
        createdAt: Date.now(),
        title: result.title,
        situation: result.situation,
        helpMode: scenario,
        languages: languagePair,
        pages,
        whatToDo: result.whatToDo,
        messages: []
      };
      setEncounters((items) => [created, ...items]);
      setActive(created);
      setInput("");
      setScreen("translate");
    } catch (reason: unknown) {
      void deletePhotos(supabase, uploaded).catch(() => undefined);
      setError(reason instanceof Error ? reason.message : "The AI request failed.");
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
      const result = await requestAI<FollowUpResult>({
        action: "followUp",
        question: asked || "What is in this photo, and what does it mean for me here?",
        image: path || undefined,
        // Without photo previews: the model needs the texts only.
        encounter: { languages, title, situation, whatToDo, messages: messages.map(({ role, text }) => ({ role, text })), pages: active.pages.map(({ original, translation }) => ({ original, translation })) },
        profile
      });
      const thumbnail = photo ? await makeThumbnail(photo) : "";
      const updated = { ...active, messages: [...active.messages, { role: "user" as const, text: asked, image: thumbnail || undefined, photo: path || undefined }, { role: "ai" as const, text: result.answer }] };
      setActive(updated);
      setEncounters((items) => items.map((item) => item.id === updated.id ? updated : item));
    } catch (reason: unknown) {
      if (path) void deletePhotos(supabase, [path]).catch(() => undefined);
      setQuestion(asked);
      setError(reason instanceof Error ? reason.message : "The AI request failed.");
    }
  }

  if (loadError) {
    return <Shell><div className="error-banner">{loadError}</div><button className="primary-button" type="button" onClick={() => window.location.reload()}>Try again<span aria-hidden="true">↻</span></button></Shell>;
  }
  if (!loaded) return <Shell><p className="loading-note">Loading your data…</p></Shell>;

  return (
    <main className="app-shell">
      <div className="phone-frame">
        <header className="topbar">
          <button className="brand" onClick={startNewTranslation} aria-label="Start a new translation">Language Companion</button>
          {screen === "profile"
            ? <button className="profile-button" type="button" aria-label="Close profile" onClick={() => setScreen(profileReturnScreen)}><CloseIcon size={20} /></button>
            : <button className="profile-button" type="button" aria-label="Open profile" onClick={openProfile}><ProfileIcon size={20} /></button>}
        </header>

        <div className="content">
          {screen === "translate" && <Translate active={active} input={input} setInput={setInput} scenario={scenario} setScenario={setScenario} customPrompt={customPrompt} setCustomPrompt={setCustomPrompt} languagePair={languagePair} setLanguagePair={setChosenLanguagePair} loading={loading} onCreate={createTranslation} question={question} setQuestion={setQuestion} onAsk={askFollowUp} onBack={() => setScreen("history")} error={error} profile={profile} onOpenProfile={openProfile} onOpenLearn={() => setScreen("learn")} onSaveDialogue={saveDialogue} onOpenEncounter={openEncounterById} />}
          {screen === "history" && <History encounters={encounters} categories={categories} onOpen={openEncounter} onDelete={deleteEncounter} onSetCategory={setEncounterCategory} onCreateCategory={createCategory} onDeleteCategory={deleteCategory} />}
          {screen === "learn" && <Learn cards={cards} status={cardStatus} markedAt={cardMarkedAt} goal={dailyGoal} reviewed={reviewed} encounterCount={encounters.length} loading={learnLoading} error={learnError} onGenerate={generateCards} onMark={markCard} onMove={moveCard} onDelete={deleteCard} />}
          {screen === "profile" && <ProfileScreen profile={profile} setProfile={setProfile} account={{ email, syncStatus, onSignOut: signOut, onDeleteAccount: deleteAccount }} />}
        </div>

        <nav className="bottom-nav" aria-label="Main navigation">
          {/* On the camera screen this bar is hidden; TranslateHome shows its own copy with the shutter in the middle. */}
          <NavButton className="nav-saved" icon={<BookmarkIcon size={26} />} label="Saved" active={screen === "history"} onClick={() => setScreen("history")} />
          <button className={`nav-center ${screen === "translate" ? "active" : ""}`} type="button" onClick={startNewTranslation}>
            <span className="nav-center-circle"><CameraIcon size={28} /></span>
            <span className="nav-center-label">Translate</span>
          </button>
          <NavButton className="nav-learn" icon={<CardsIcon size={26} />} label="Learn" active={screen === "learn"} onClick={() => setScreen("learn")} />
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

function NavButton({ className, icon, label, active, onClick }: { className: string; icon: React.ReactNode; label: string; active: boolean; onClick: () => void }) {
  return <button className={`nav-button ${className} ${active ? "active" : ""}`} onClick={onClick}><span>{icon}</span>{label}</button>;
}
function Translate({ active, input, setInput, scenario, setScenario, customPrompt, setCustomPrompt, languagePair, setLanguagePair, loading, onCreate, question, setQuestion, onAsk, onBack, error, profile, onOpenProfile, onOpenLearn, onSaveDialogue, onOpenEncounter }: { active: Encounter | null; input: string; setInput: (value: string) => void; scenario: Scenario; setScenario: (value: Scenario) => void; customPrompt: string; setCustomPrompt: (value: string) => void; languagePair: LanguagePair; setLanguagePair: (value: LanguagePair | null) => void; loading: boolean; onCreate: (photos?: string[]) => void; question: string; setQuestion: (value: string) => void; onAsk: (photo?: string) => Promise<void>; onBack: () => void; error: string; profile: Profile; onOpenProfile: () => void; onOpenLearn: () => void; onSaveDialogue: (encounter: Encounter) => void; onOpenEncounter: (id: string) => void }) {
  if (!active) return <TranslateHome input={input} setInput={setInput} scenario={scenario} setScenario={setScenario} customPrompt={customPrompt} setCustomPrompt={setCustomPrompt} languagePair={languagePair} setLanguagePair={setLanguagePair} loading={loading} onCreate={onCreate} error={error} profile={profile} onOpenProfile={onOpenProfile} onOpenSaved={onBack} onOpenLearn={onOpenLearn} onSaveDialogue={onSaveDialogue} onOpenEncounter={onOpenEncounter} />;
  return <TranslateResult key={active.id} active={active} question={question} setQuestion={setQuestion} onAsk={onAsk} onBack={onBack} error={error} nativeLanguage={profile.native} />;
}
