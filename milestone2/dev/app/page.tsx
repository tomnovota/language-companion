"use client";

import { useEffect, useRef, useState } from "react";
import { BookmarkIcon, CameraIcon, CardsIcon, CloseIcon, ProfileIcon, TrashIcon } from "./components/Icons";
import { Learn } from "./components/Learn";
import { TranslateHome, scenarioDetails } from "./components/TranslateHome";
import { TranslateResult } from "./components/TranslateResult";
import { formatDateTime } from "./format";

type Screen = "translate" | "history" | "learn" | "profile";
export type Scenario = "Auto" | "Just translate" | "What should I do?" | "Recommend for me" | "Help me say it" | "Custom prompt";
type Message = { role: "user" | "ai"; text: string };
// Original, translation and whatToDo are Markdown texts from the AI.
export type Encounter = {
  id: string;
  createdAt: number;        // when the encounter was saved, shown as a stamp in History
  title: string;
  situation: string;        // what the AI thinks the situation is
  helpMode: Scenario;       // the "How should AI help?" mode the learner chose
  languages: LanguagePair;  // translated from → into
  original: string;         // Markdown: typed text, or the text read from the photo
  translation: string;      // Markdown: full translation with the same structure as original
  whatToDo: string;         // Markdown: the help for the chosen mode (steps, recommendations, phrases…)
  messages: Message[];      // follow-up questions and answers
};
// Anki-style card of the Learn screen: one word or phrase in the target language.
// context describes the situation where the learner can use it.
export type Phrase = { id: string; target: string; meaning: string; pronunciation: string; context: string };
export type CardStatus = "got-it" | "again";
// The pair of languages for translating
export type LanguagePair = { from: string; to: string };
export type Profile = {
  native: string;
  learning: string;
  country: string;
  reason: string;
  level: string;
  nationality: string;
  age: string;
  occupation: string;
  note: string;
  feedback: string;
  dailyGoal: string;
};

const initialProfile: Profile = {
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
// Local calendar day, used to reset the daily practice count.
function todayKey() {
  return new Date().toLocaleDateString("en-CA");
}

const seedEncounter: Encounter = {
  id: "breakfast",
  createdAt: Date.now(),
  title: "Ordering breakfast in Taipei",
  situation: "Taiwanese breakfast shop menu",
  helpMode: "Auto",
  languages: { from: "Chinese (Traditional)", to: "English" },
  original: "## 蛋餅\n\n| 品項 | 價格 |\n| --- | --- |\n| 原味蛋餅 | $30 |\n| 起司蛋餅 | $40 |\n| 玉米蛋餅 | $45 |\n\n## 飲料\n\n| 品項 | 價格 |\n| --- | --- |\n| 豆漿（大） | $25 |\n| 紅茶（大） | $20 |\n\n老闆，我要一個起司蛋餅和一杯大杯豆漿。",
  translation: "## Egg crêpes\n\n| Item | Price |\n| --- | --- |\n| Plain egg crêpe | $30 |\n| Cheese egg crêpe | $40 |\n| Corn egg crêpe | $45 |\n\n## Drinks\n\n| Item | Price |\n| --- | --- |\n| Soy milk (large) | $25 |\n| Black tea (large) | $20 |\n\nBoss, I'd like one cheese egg crêpe and a large soy milk.",
  whatToDo: "1. Order by pointing at the item and saying **我要一個起司蛋餅** (wǒ yào yí ge qǐsī dànbǐng, I'd like one cheese egg crêpe).\n2. Breakfast shops are busiest and cheapest before 10:00, so popular items can sell out.\n3. Soy milk can be sweet (**甜豆漿**) or savoury (**鹹豆漿**); ask for **我要甜的** (wǒ yào tián de, I'd like the sweet one).",
  messages: []
};

// Encounters saved by an older version of the app (source, scenario, advice, insight, phrases)
// are converted to the current shape, so a history saved in the browser keeps working.
type SavedEncounter = Partial<Encounter> & { source?: string; scenario?: string; advice?: string[]; date?: string };
function upgradeEncounter(saved: SavedEncounter): Encounter {
  return {
    id: saved.id ?? `${Date.now()}-${Math.random()}`,
    createdAt: saved.createdAt ?? Date.now(),
    title: saved.title ?? "Saved translation",
    situation: saved.situation ?? saved.scenario ?? "",
    helpMode: saved.helpMode ?? "Auto",
    languages: saved.languages ?? { from: "Detect", to: "English" },
    original: saved.original ?? saved.source ?? "",
    translation: saved.translation ?? "",
    whatToDo: saved.whatToDo ?? (saved.advice ?? []).map((item) => `- ${item}`).join("\n"),
    messages: saved.messages ?? []
  };
}

async function requestAI<T>(body: Record<string, unknown>): Promise<T> {
  const response = await fetch("/api/companion", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body)
  });
  const result = await response.json() as T & { error?: string };
  if (!response.ok) throw new Error(result.error ?? "The AI request failed.");
  return result;
}

export default function Page() {
  const [screen, setScreen] = useState<Screen>("translate");
  const [profileReturnScreen, setProfileReturnScreen] = useState<Screen>("translate"); // where the ✕ on the profile goes back to
  const [profile, setProfile] = useState<Profile>(initialProfile);
  const [encounters, setEncounters] = useState<Encounter[]>([seedEncounter]);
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
  const [loaded, setLoaded] = useState(false); // no writing to storage before the saved state is read

  useEffect(() => {
    const saved = localStorage.getItem("lingo-state");
    if (saved) {
      const parsed = JSON.parse(saved) as { profile?: Profile; encounters?: SavedEncounter[]; learn?: { cards?: Phrase[]; status?: Record<string, CardStatus>; markedAt?: Record<string, number>; reviewed?: number; date?: string } };
      if (parsed.profile) setProfile({ ...initialProfile, ...parsed.profile });
      if (parsed.encounters?.length) setEncounters(parsed.encounters.map(upgradeEncounter));
      if (parsed.learn) {
        setCards(parsed.learn.cards ?? []);
        setCardStatus(parsed.learn.status ?? {});
        // Cards marked before the stamps existed get the moment their card was created, which is part of the id.
        const stamps = { ...(parsed.learn.markedAt ?? {}) };
        for (const id of Object.keys(parsed.learn.status ?? {})) {
          if (!stamps[id]) stamps[id] = Number(id.split("-")[0]) || Date.now();
        }
        setCardMarkedAt(stamps);
        // The count belongs to one day only; a new day starts at zero.
        setReviewed(parsed.learn.date === todayKey() ? parsed.learn.reviewed ?? 0 : 0);
      }
    }
    setReviewedDate(todayKey());
    setLoaded(true);
  }, []);
  useEffect(() => {
    if (!loaded) return;
    localStorage.setItem("lingo-state", JSON.stringify({ profile, encounters, learn: { cards, status: cardStatus, markedAt: cardMarkedAt, reviewed, date: reviewedDate } }));
  }, [loaded, profile, encounters, cards, cardStatus, cardMarkedAt, reviewed, reviewedDate]);

  // Cards per day from the optional profile settings; 10 by default. Also the size of each new batch.
  const dailyGoal = Math.min(30, Math.max(1, Number.parseInt(profile.dailyGoal, 10) || 10));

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
  // Asks the API for a new batch of cards built from the profile and the saved encounters.
  // New cards are added to the existing ones, so the cards already practised stay in the lists.
  async function generateCards() {
    setLearnLoading(true);
    setLearnError("");
    try {
      const result = await requestAI<{ cards: Omit<Phrase, "id">[] }>({
        action: "learn",
        profile,
        count: dailyGoal,
        // Cards the learner already has, so the new batch adds to the deck instead of repeating it.
        known: cards.map((card) => card.target),
        encounters: encounters.slice(0, 8).map((item) => ({
          title: item.title,
          situation: item.situation,
          translation: item.translation,
          whatToDo: item.whatToDo,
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
  // Translates the typed text, or the photo when one is given (a JPEG data URL from the camera or gallery).
  function createTranslation(photo = "") {
    if (!photo && !input.trim()) return;
    setLoading(true);
    setError("");
    requestAI<{ title: string; situation: string; original: string; translation: string; whatToDo: string }>({
      action: "translate",
      ...(photo ? { image: photo } : { source: input.trim() }),
      scenario,
      ...(scenario === "Custom prompt" ? { customPrompt } : {}),
      languages: languagePair,
      profile,
      // Local date and time, so the AI can take the time of day into account (e.g. breakfast, closing time).
      context: { localTime: new Date().toLocaleString("en-GB", { weekday: "long", day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" }) }
    })
      .then((result) => {
        const created: Encounter = {
          ...result,
          id: `${Date.now()}`,
          createdAt: Date.now(),
          helpMode: scenario,
          languages: languagePair,
          original: result.original || (photo ? "No readable text was found in the photo." : input.trim()),
          messages: []
        };
        setEncounters((items) => [created, ...items]);
        setActive(created);
        setInput("");
        setScreen("translate");
      })
      .catch((reason: unknown) => setError(reason instanceof Error ? reason.message : "The AI request failed."))
      .finally(() => setLoading(false));
  }
  async function askFollowUp() {
    if (!active || !question.trim()) return;
    const asked = question.trim();
    setQuestion("");
    setError("");
    try {
      const result = await requestAI<{ answer: string }>({ action: "followUp", question: asked, encounter: active, profile });
      const updated = { ...active, messages: [...active.messages, { role: "user" as const, text: asked }, { role: "ai" as const, text: result.answer }] };
      setActive(updated);
      setEncounters((items) => items.map((item) => item.id === updated.id ? updated : item));
    } catch (reason: unknown) {
      setQuestion(asked);
      setError(reason instanceof Error ? reason.message : "The AI request failed.");
    }
  }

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
          {screen === "translate" && <Translate active={active} input={input} setInput={setInput} scenario={scenario} setScenario={setScenario} customPrompt={customPrompt} setCustomPrompt={setCustomPrompt} languagePair={languagePair} setLanguagePair={setChosenLanguagePair} loading={loading} onCreate={createTranslation} question={question} setQuestion={setQuestion} onAsk={askFollowUp} onBack={() => setScreen("history")} error={error} profile={profile} onOpenProfile={openProfile} onOpenLearn={() => setScreen("learn")} />}
          {screen === "history" && <History encounters={encounters} onOpen={openEncounter} onDelete={deleteEncounter} />}
          {screen === "learn" && <Learn cards={cards} status={cardStatus} markedAt={cardMarkedAt} goal={dailyGoal} reviewed={reviewed} encounterCount={encounters.length} loading={learnLoading} error={learnError} onGenerate={generateCards} onMark={markCard} onMove={moveCard} onDelete={deleteCard} />}
          {screen === "profile" && <Profile profile={profile} setProfile={setProfile} onSave={() => { showToast("Profile saved"); startNewTranslation(); }} />}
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
function Translate({ active, input, setInput, scenario, setScenario, customPrompt, setCustomPrompt, languagePair, setLanguagePair, loading, onCreate, question, setQuestion, onAsk, onBack, error, profile, onOpenProfile, onOpenLearn }: { active: Encounter | null; input: string; setInput: (value: string) => void; scenario: Scenario; setScenario: (value: Scenario) => void; customPrompt: string; setCustomPrompt: (value: string) => void; languagePair: LanguagePair; setLanguagePair: (value: LanguagePair | null) => void; loading: boolean; onCreate: (photo?: string) => void; question: string; setQuestion: (value: string) => void; onAsk: () => Promise<void>; onBack: () => void; error: string; profile: Profile; onOpenProfile: () => void; onOpenLearn: () => void }) {
  if (!active) return <TranslateHome input={input} setInput={setInput} scenario={scenario} setScenario={setScenario} customPrompt={customPrompt} setCustomPrompt={setCustomPrompt} languagePair={languagePair} setLanguagePair={setLanguagePair} loading={loading} onCreate={onCreate} error={error} profile={profile} onOpenProfile={onOpenProfile} onOpenSaved={onBack} onOpenLearn={onOpenLearn} />;
  return <TranslateResult active={active} question={question} setQuestion={setQuestion} onAsk={onAsk} onBack={onBack} error={error} />;
}
function History({ encounters, onOpen, onDelete }: { encounters: Encounter[]; onOpen: (item: Encounter) => void; onDelete: (id: string) => void }) {
  return (
    <section className="history-screen">
      <div className="timeline">
        {encounters.map((item) => (
          <div className="history-row" key={item.id}>
            <button className="history-open" onClick={() => onOpen(item)}>
              {/* The icon shows which help mode the encounter came from. */}
              <span className="timeline-dot" title={item.helpMode}>{scenarioDetails[item.helpMode]?.icon ?? "✦"}</span>
              <span className="history-copy">
                <strong>{item.title}</strong>
                <time className="history-date" dateTime={new Date(item.createdAt).toISOString()}>{formatDateTime(item.createdAt)}</time>
              </span>
              <b>›</b>
            </button>
            <button className="history-delete" type="button" aria-label={`Delete ${item.title}`} onClick={() => onDelete(item.id)}>
              <TrashIcon />
            </button>
          </div>
        ))}
      </div>
    </section>
  );
}
function Profile({ profile, setProfile, onSave }: { profile: Profile; setProfile: (profile: Profile) => void; onSave: () => void }) {
  const update = (key: keyof Profile, value: string) => setProfile({ ...profile, [key]: value });
  const languages = ["Czech", "German", "English", "Japanese", "Chinese (Simplified)", "Chinese (Traditional)"];
  const [showOptional, setShowOptional] = useState(false);
  return <section className="profile-screen"><div className="settings-label">Main settings</div><div className="form-card"><label>Native language<select value={profile.native} onChange={(event) => update("native", event.target.value)}>{languages.map((language) => <option key={language}>{language}</option>)}</select></label><label>Language I&apos;m learning<select value={profile.learning} onChange={(event) => update("learning", event.target.value)}>{languages.map((language) => <option key={language}>{language}</option>)}</select></label><label>Destination country<input value={profile.country} onChange={(event) => update("country", event.target.value)} placeholder="e.g. Japan" /></label><label>Reason for travel <span className="optional-label">optional</span><input value={profile.reason} onChange={(event) => update("reason", event.target.value)} placeholder="e.g. university exchange" /></label><label>Language level<select value={profile.level} onChange={(event) => update("level", event.target.value)}><option>Beginner</option><option>Intermediate</option><option>Advanced</option></select></label><label>Cards to practise per day<input value={profile.dailyGoal} onChange={(event) => update("dailyGoal", event.target.value)} inputMode="numeric" placeholder="10" /></label></div><button className="optional-toggle" type="button" aria-expanded={showOptional} onClick={() => setShowOptional((value) => !value)}><span>Additional</span><span className="optional-toggle-icon">{showOptional ? "−" : "+"}</span></button>{showOptional && <div className="form-card optional-settings"><label>Nationality <span className="optional-label">optional</span><input value={profile.nationality} onChange={(event) => update("nationality", event.target.value)} /></label><label>Age <span className="optional-label">optional</span><input value={profile.age} onChange={(event) => update("age", event.target.value)} inputMode="numeric" /></label><label>Occupation <span className="optional-label">optional</span><input value={profile.occupation} onChange={(event) => update("occupation", event.target.value)} /></label><label>Personal note <span className="optional-label">optional</span><textarea value={profile.note} onChange={(event) => update("note", event.target.value)} placeholder="Allergies, university, accessibility needs..." rows={3} /></label><label>Personalize Language Companion <span className="optional-label">optional</span><textarea value={profile.feedback} onChange={(event) => update("feedback", event.target.value)} placeholder="e.g. make learning cards only from things related to restaurants" rows={3} /></label></div>}<button className="primary-button full-button" onClick={onSave}>Save context <span>→</span></button></section>;
}
