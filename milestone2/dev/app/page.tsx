"use client";

import { useEffect, useState } from "react";
import { BookmarkIcon, CameraIcon, CardsIcon, CloseIcon, ProfileIcon } from "./components/Icons";
import { TranslateHome } from "./components/TranslateHome";
import { TranslateResult } from "./components/TranslateResult";

type Screen = "translate" | "history" | "learn" | "profile";
export type Scenario = "Auto" | "Just translate" | "What should I do?" | "Recommend for me" | "Help me say it" | "Custom prompt";
type Message = { role: "user" | "ai"; text: string };
// Original, translation and whatToDo are Markdown texts from the AI.
export type Encounter = {
  id: string;
  date: string;
  title: string;
  situation: string;        // what the AI thinks the situation is
  helpMode: Scenario;       // the "How should AI help?" mode the learner chose
  languages: LanguagePair;  // translated from → into
  original: string;         // Markdown: typed text, or the text read from the photo
  translation: string;      // Markdown: full translation with the same structure as original
  whatToDo: string;         // Markdown: the help for the chosen mode (steps, recommendations, phrases…)
  messages: Message[];      // follow-up questions and answers
};
// Phrases for the Learn screen
export type Phrase = { target: string; meaning: string; pronunciation: string; context: string };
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
};

const initialProfile: Profile = {
  native: "English",
  learning: "Japanese",
  country: "Japan",
  reason: "",
  level: "Beginner",
  nationality: "",
  age: "",
  occupation: "",
  note: "",
  feedback: ""
};
const samplePhrases: Phrase[] = [
  { target: "おすすめは何ですか？", meaning: "What do you recommend?", pronunciation: "Osusume wa nan desu ka?", context: "Useful when choosing from a menu." },
  { target: "これを一つお願いします。", meaning: "One of these, please.", pronunciation: "Kore o hitotsu onegai shimasu.", context: "A simple way to order while pointing." },
  { target: "お会計お願いします。", meaning: "The bill, please.", pronunciation: "O-kaikei onegai shimasu.", context: "Use this when you are ready to pay." }
];
const seedEncounter: Encounter = {
  id: "ramen",
  date: "Today",
  title: "Ordering at a ramen shop",
  situation: "Ramen shop menu",
  helpMode: "Auto",
  languages: { from: "Japanese", to: "English" },
  original: "ラーメン 900円\nおすすめは何ですか？",
  translation: "Ramen — ¥900\nWhat do you recommend?",
  whatToDo: "- Point to the item you want and say **これを一つお願いします** (kore o hitotsu onegai shimasu, one of these, please).\n- Most ramen shops expect payment at the counter or at a ticket machine before eating.\n- You can ask for less spicy with **辛くないものはありますか？** (karakunai mono wa arimasu ka?).",
  messages: [{ role: "ai", text: "I spotted a ramen menu. The staff will understand simple, polite phrases — you’ve got this!" }]
};

// Encounters saved by an older version of the app (source, scenario, advice, insight, phrases)
// are converted to the current shape, so a history saved in the browser keeps working.
type SavedEncounter = Partial<Encounter> & { source?: string; scenario?: string; advice?: string[] };
function upgradeEncounter(saved: SavedEncounter): Encounter {
  return {
    id: saved.id ?? `${Date.now()}-${Math.random()}`,
    date: saved.date ?? "",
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
  const [learnIndex, setLearnIndex] = useState(0);
  const [revealed, setRevealed] = useState(false);
  const [toast, setToast] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    const saved = localStorage.getItem("lingo-state");
    if (saved) {
      const parsed = JSON.parse(saved) as { profile?: Profile; encounters?: SavedEncounter[] };
      if (parsed.profile) setProfile({ ...initialProfile, ...parsed.profile });
      if (parsed.encounters?.length) setEncounters(parsed.encounters.map(upgradeEncounter));
    }
  }, []);
  useEffect(() => {
    localStorage.setItem("lingo-state", JSON.stringify({ profile, encounters }));
  }, [profile, encounters]);

  // Translations no longer contain phrases; the Learn screen will generate its own. Until then it shows samples.
  const phrases = samplePhrases;
  const currentPhrase = phrases[learnIndex % Math.max(phrases.length, 1)] ?? samplePhrases[0];

  function showToast(message: string) {
    setToast(message);
    window.setTimeout(() => setToast(""), 2400);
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
          date: "Just now",
          helpMode: scenario,
          languages: languagePair,
          original: result.original || (photo ? "No readable text was found in the photo." : input.trim()),
          messages: [{ role: "ai", text: "I turned this into practical language help. Ask me anything about the situation." }]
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
          <button className="brand" onClick={startNewTranslation} aria-label="Start a new translation"><span className="brand-mark">✦</span><span>Lingo</span></button>
          {screen === "profile"
            ? <button className="profile-button" type="button" aria-label="Close profile" onClick={() => setScreen(profileReturnScreen)}><CloseIcon size={20} /></button>
            : <button className="profile-button" type="button" aria-label="Open profile" onClick={openProfile}><ProfileIcon size={20} /></button>}
        </header>

        <div className="content">
          {screen === "translate" && <Translate active={active} input={input} setInput={setInput} scenario={scenario} setScenario={setScenario} customPrompt={customPrompt} setCustomPrompt={setCustomPrompt} languagePair={languagePair} setLanguagePair={setChosenLanguagePair} loading={loading} onCreate={createTranslation} question={question} setQuestion={setQuestion} onAsk={askFollowUp} onBack={() => setScreen("history")} onNew={startNewTranslation} error={error} profile={profile} onOpenProfile={openProfile} onOpenLearn={() => setScreen("learn")} />}
          {screen === "history" && <History encounters={encounters} onOpen={openEncounter} />}
          {screen === "learn" && <Learn phrase={currentPhrase} revealed={revealed} setRevealed={setRevealed} onNext={() => { setLearnIndex((value) => value + 1); setRevealed(false); }} onDone={() => showToast("Nice work — phrase marked as learned")} />}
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
        {toast && <div className="toast">{toast}</div>}
      </div>
    </main>
  );
}

function NavButton({ className, icon, label, active, onClick }: { className: string; icon: React.ReactNode; label: string; active: boolean; onClick: () => void }) {
  return <button className={`nav-button ${className} ${active ? "active" : ""}`} onClick={onClick}><span>{icon}</span>{label}</button>;
}
function Translate({ active, input, setInput, scenario, setScenario, customPrompt, setCustomPrompt, languagePair, setLanguagePair, loading, onCreate, question, setQuestion, onAsk, onBack, onNew, error, profile, onOpenProfile, onOpenLearn }: { active: Encounter | null; input: string; setInput: (value: string) => void; scenario: Scenario; setScenario: (value: Scenario) => void; customPrompt: string; setCustomPrompt: (value: string) => void; languagePair: LanguagePair; setLanguagePair: (value: LanguagePair | null) => void; loading: boolean; onCreate: (photo?: string) => void; question: string; setQuestion: (value: string) => void; onAsk: () => Promise<void>; onBack: () => void; onNew: () => void; error: string; profile: Profile; onOpenProfile: () => void; onOpenLearn: () => void }) {
  if (!active) return <TranslateHome input={input} setInput={setInput} scenario={scenario} setScenario={setScenario} customPrompt={customPrompt} setCustomPrompt={setCustomPrompt} languagePair={languagePair} setLanguagePair={setLanguagePair} loading={loading} onCreate={onCreate} error={error} profile={profile} onOpenProfile={onOpenProfile} onOpenSaved={onBack} onOpenLearn={onOpenLearn} />;
  return <TranslateResult active={active} question={question} setQuestion={setQuestion} onAsk={onAsk} onBack={onBack} onNew={onNew} error={error} />;
}
function History({ encounters, onOpen }: { encounters: Encounter[]; onOpen: (item: Encounter) => void }) {
  return <section><div className="eyebrow">YOUR JOURNEY</div><h1 className="page-title">Encounter<br /><em>history</em></h1><p className="lede">Every confusing moment becomes something you can use next time.</p><div className="timeline">{encounters.map((item, index) => <button className="history-row" key={item.id} onClick={() => onOpen(item)}><span className="timeline-dot">{index === 0 ? "✦" : "•"}</span><span><small>{item.date} · {item.situation}</small><strong>{item.title}</strong><em>{item.translation.split("\n")[0]}</em></span><b>›</b></button>)}</div></section>;
}
function Learn({ phrase, revealed, setRevealed, onNext, onDone }: { phrase: Phrase; revealed: boolean; setRevealed: (value: boolean) => void; onNext: () => void; onDone: () => void }) {
  return <section><div className="eyebrow">PERSONAL PRACTICE</div><h1 className="page-title">Small steps,<br /><em>big progress.</em></h1><div className="learn-progress"><span /><span /><span /><span className="muted" /></div><p className="practice-count">PHRASE 1 OF 4</p><button className={`flash-card ${revealed ? "revealed" : ""}`} onClick={() => setRevealed(!revealed)}><span className="card-context">FROM YOUR RAMEN ENCOUNTER</span><strong>{phrase.target}</strong>{revealed ? <><span className="card-meaning">{phrase.meaning}</span><span className="pronunciation">{phrase.pronunciation}</span><small>{phrase.context}</small></> : <span className="tap-hint">Tap to reveal meaning</span>}</button><div className="practice-actions"><button className="again-button" onClick={onNext}>↻<span>Again</span></button><button className="learned-button" onClick={onDone}>✓<span>Got it</span></button></div><p className="learn-note">These phrases are chosen from your real encounters and tailored to your {revealed ? "learning" : "beginner"} level.</p></section>;
}
function Profile({ profile, setProfile, onSave }: { profile: Profile; setProfile: (profile: Profile) => void; onSave: () => void }) {
  const update = (key: keyof Profile, value: string) => setProfile({ ...profile, [key]: value });
  const languages = ["Czech", "German", "English", "Japanese", "Chinese (Simplified)", "Chinese (Traditional)"];
  const [showOptional, setShowOptional] = useState(false);
  return <section><div className="eyebrow">YOUR CONTEXT</div><h1 className="page-title">Make Lingo<br /><em>yours.</em></h1><p className="lede">Your context helps the AI give advice that fits your actual life.</p><div className="form-card"><label>Native language<select value={profile.native} onChange={(event) => update("native", event.target.value)}>{languages.map((language) => <option key={language}>{language}</option>)}</select></label><label>Language I&apos;m learning<select value={profile.learning} onChange={(event) => update("learning", event.target.value)}>{languages.map((language) => <option key={language}>{language}</option>)}</select></label><label>Destination country<input value={profile.country} onChange={(event) => update("country", event.target.value)} placeholder="e.g. Japan" /></label><label>Reason for travel <span className="optional-label">optional</span><input value={profile.reason} onChange={(event) => update("reason", event.target.value)} placeholder="e.g. university exchange" /></label><label>Language level<select value={profile.level} onChange={(event) => update("level", event.target.value)}><option>Beginner</option><option>Intermediate</option><option>Advanced</option></select></label></div><button className="optional-toggle" type="button" aria-expanded={showOptional} onClick={() => setShowOptional((value) => !value)}><span>Optional settings</span><span className="optional-toggle-icon">{showOptional ? "−" : "+"}</span></button>{showOptional && <div className="form-card optional-settings"><label>Nationality <span className="optional-label">optional</span><input value={profile.nationality} onChange={(event) => update("nationality", event.target.value)} /></label><label>Age <span className="optional-label">optional</span><input value={profile.age} onChange={(event) => update("age", event.target.value)} inputMode="numeric" /></label><label>Occupation <span className="optional-label">optional</span><input value={profile.occupation} onChange={(event) => update("occupation", event.target.value)} /></label><label>Personal note <span className="optional-label">optional</span><textarea value={profile.note} onChange={(event) => update("note", event.target.value)} placeholder="Allergies, university, accessibility needs..." rows={3} /></label><label>Feedback to improve Lingo <span className="optional-label">optional</span><textarea value={profile.feedback} onChange={(event) => update("feedback", event.target.value)} placeholder="What should Lingo do better?" rows={3} /></label></div>}<button className="primary-button full-button" onClick={onSave}>Save context <span>→</span></button></section>;
}
