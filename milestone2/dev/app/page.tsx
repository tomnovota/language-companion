"use client";

import { useEffect, useMemo, useState } from "react";
import Learn from "./components/Learn";

type Screen = "translate" | "history" | "learn" | "profile";
type Scenario = "Auto" | "Menu & ordering" | "Step-by-step" | "Shopping";
type Message = { role: "user" | "ai"; text: string };
type Encounter = {
  id: string;
  title: string;
  scenario: string;
  date: string;
  source: string;
  translation: string;
  advice: string[];
  phrases: Phrase[];
  messages: Message[];
};
type Phrase = { target: string; meaning: string; pronunciation: string; context: string };
type Profile = {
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
  title: "Ordering at a ramen shop",
  scenario: "Menu & ordering",
  date: "",
  source: "ラーメン 900円\nおすすめは何ですか？",
  translation: "Ramen — ¥900\nWhat do you recommend?",
  advice: ["Point to the item you want and say “これを一つお願いします” (one of these, please).", "Most ramen shops expect payment at the counter or at a ticket machine before eating.", "You can ask for less spicy with “辛くないものはありますか？”"],
  phrases: samplePhrases,
  messages: []
};

function withoutSampleGreeting(messages: Message[]) {
  return messages.filter((message) => !(message.role === "ai" && message.text === "I spotted a ramen menu. The staff will understand simple, polite phrases — you’ve got this!"));
}

const scenarios: Scenario[] = ["Auto", "Menu & ordering", "Step-by-step", "Shopping"];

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
  const [profile, setProfile] = useState<Profile>(initialProfile);
  const [encounters, setEncounters] = useState<Encounter[]>([seedEncounter]);
  const [storageLoaded, setStorageLoaded] = useState(false);
  const [active, setActive] = useState<Encounter | null>(null);
  const [scenario, setScenario] = useState<Scenario>("Auto");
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
      const parsed = JSON.parse(saved) as { profile?: Profile; encounters?: Encounter[] };
      if (parsed.profile) setProfile({ ...initialProfile, ...parsed.profile });
      if (Array.isArray(parsed.encounters)) setEncounters(parsed.encounters.map((item) => ({ ...item, messages: withoutSampleGreeting(item.messages) })));
    }
    setStorageLoaded(true);
  }, []);
  useEffect(() => {
    if (!storageLoaded) return;
    localStorage.setItem("lingo-state", JSON.stringify({ profile, encounters }));
  }, [profile, encounters, storageLoaded]);

  const phrases = useMemo(() => encounters.flatMap((item) => item.phrases), [encounters]);
  const currentPhrase = phrases[learnIndex % Math.max(phrases.length, 1)] ?? samplePhrases[0];

  function showToast(message: string) {
    setToast(message);
    window.setTimeout(() => setToast(""), 2400);
  }
  function deleteEncounter(item: Encounter) {
    if (!window.confirm(`Delete “${item.title}” and its conversation history?`)) return;
    setEncounters((items) => items.filter((entry) => entry.id !== item.id));
    if (active?.id === item.id) { setActive(null); setQuestion(""); setError(""); }
    showToast("History entry deleted");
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
  function createTranslation() {
    if (!input.trim()) return;
    setLoading(true);
    setError("");
    requestAI<{ title: string; scenario: string; translation: string; advice: string[]; phrases: Phrase[] }>({ action: "translate", source: input.trim(), scenario, profile })
      .then((result) => {
        const created: Encounter = {
          ...result,
          id: `${Date.now()}`,
          date: new Date().toISOString(),
          source: input.trim(),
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
      const result = await requestAI<{ answer: string }>({ action: "followUp", question: asked, encounter: active });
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
        </header>

        <div className="content">
          {screen === "translate" && <Translate active={active} input={input} setInput={setInput} scenario={scenario} setScenario={setScenario} loading={loading} onCreate={createTranslation} question={question} setQuestion={setQuestion} onAsk={askFollowUp} onBack={() => setScreen("history")} onNew={startNewTranslation} error={error} />}
          {screen === "history" && <History encounters={encounters} onOpen={openEncounter} onDelete={deleteEncounter} />}
          {screen === "learn" && <Learn profile={profile} encounters={encounters} phrase={currentPhrase} revealed={revealed} setRevealed={setRevealed} onNext={() => { setLearnIndex((value) => value + 1); setRevealed(false); }} onDone={() => showToast("Nice work — phrase marked as learned")} />}
          {screen === "profile" && <Profile profile={profile} setProfile={setProfile} onSave={() => { showToast("Profile saved"); startNewTranslation(); }} />}
        </div>

        <nav className="bottom-nav" aria-label="Main navigation">
          <NavButton icon="◎" label="Profile" active={screen === "profile"} onClick={() => setScreen("profile")} />
          <NavButton icon="⌕" label="Translate" active={screen === "translate"} onClick={startNewTranslation} />
          <NavButton icon="▣" label="History" active={screen === "history"} onClick={() => setScreen("history")} />
          <NavButton icon="◇" label="Learn" active={screen === "learn"} onClick={() => setScreen("learn")} />
        </nav>
        {toast && <div className="toast">{toast}</div>}
      </div>
    </main>
  );
}

function NavButton({ icon, label, active, onClick }: { icon: string; label: string; active: boolean; onClick: () => void }) {
  return <button className={`nav-button ${active ? "active" : ""}`} onClick={onClick}><span>{icon}</span>{label}</button>;
}
function Translate({ active, input, setInput, scenario, setScenario, loading, onCreate, question, setQuestion, onAsk, onBack, onNew, error }: { active: Encounter | null; input: string; setInput: (value: string) => void; scenario: Scenario; setScenario: (value: Scenario) => void; loading: boolean; onCreate: () => void; question: string; setQuestion: (value: string) => void; onAsk: () => void; onBack: () => void; onNew: () => void; error: string }) {
  if (!active) return <section><button className="back-button" onClick={onBack}>← History</button><div className="eyebrow">NEW ENCOUNTER</div><h1 className="page-title">What are you<br /><em>looking at?</em></h1><p className="lede">Type a phrase, paste a menu, or describe what you need help with.</p>{error && <div className="error-banner">{error}</div>}<div className="input-panel"><textarea value={input} onChange={(event) => setInput(event.target.value)} placeholder="e.g. Paste text from a menu..." rows={5} /><div className="input-actions"><button className="secondary-button" onClick={() => setInput("ラーメン 900円\nおすすめは何ですか？")}>＋ Use sample menu</button><button className="primary-button compact" onClick={onCreate} disabled={loading || !input.trim()}>{loading ? "Thinking..." : "Understand →"}</button></div></div><label className="field-label">Help me with <select value={scenario} onChange={(event) => setScenario(event.target.value as Scenario)}>{scenarios.map((item) => <option key={item}>{item}</option>)}</select></label><div className="photo-card"><span className="photo-symbol">▧</span><strong>Photo translation</strong><small>Camera upload is ready for the next iteration</small></div></section>;
  return <section><div className="result-toolbar"><button className="back-button" onClick={onBack}>← All encounters</button><button className="new-button" onClick={onNew}>＋ New translation</button></div><div className="result-heading"><div><div className="eyebrow">{active.scenario.toUpperCase()}</div><h1 className="page-title">{active.title}</h1></div><span className="confidence">AI · live</span></div>{error && <div className="error-banner">{error}</div>}<div className="source-card"><div className="source-label">ORIGINAL</div><p>{active.source}</p></div><div className="result-card"><div className="result-label">IN PLAIN ENGLISH <span>✦ AI</span></div><p className="translation">{active.translation}</p><div className="advice-block"><strong>What to do next</strong>{active.advice.map((item) => <p key={item}><span>✓</span>{item}</p>)}</div></div><div className="chat-block"><div className="section-heading"><h2>Ask a follow-up</h2><span className="sparkle">✦</span></div>{withoutSampleGreeting(active.messages).map((message, index) => <div className={`message ${message.role}`} key={`${message.text}-${index}`}>{message.text}</div>)}<div className="chat-input"><input value={question} onChange={(event) => setQuestion(event.target.value)} onKeyDown={(event) => event.key === "Enter" && onAsk()} placeholder="e.g. How do I ask for less spicy?" /><button onClick={onAsk}>↑</button></div></div></section>;
}
function formatEncounterDate(value: string) {
  // Earlier versions stored labels such as Today / Just now, not timestamps.
  if (!/^\d{4}-\d{2}-\d{2}T/.test(value)) return "Date unavailable";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "Date unavailable";
  return new Intl.DateTimeFormat("zh-TW", {
    year: "numeric", month: "2-digit", day: "2-digit",
    hour: "2-digit", minute: "2-digit", hourCycle: "h23"
  }).format(date);
}

function History({ encounters, onOpen, onDelete }: { encounters: Encounter[]; onOpen: (item: Encounter) => void; onDelete: (item: Encounter) => void }) {
  return <section><div className="eyebrow">YOUR JOURNEY</div>
    {!encounters.length && <p className="lede">No history yet. Start a new translation to save an encounter.</p>}
    <div className="timeline">{encounters.map((item, index) => <div className="history-entry" key={item.id}>
      <button className="history-row" onClick={() => onOpen(item)}><span className="timeline-dot">{index === 0 ? "✦" : "•"}</span><span><small>{formatEncounterDate(item.date)} · {item.scenario}</small><strong>{item.title}</strong><em>{item.translation.split("\n")[0]}</em></span><b>›</b></button>
      <button type="button" className="history-delete" aria-label={`Delete ${item.title}`} onClick={() => onDelete(item)}>Delete</button>
    </div>)}</div></section>;
}

function Profile({ profile, setProfile, onSave }: { profile: Profile; setProfile: (profile: Profile) => void; onSave: () => void }) {
  const update = (key: keyof Profile, value: string) => setProfile({ ...profile, [key]: value });
  const languages = ["Czech", "German", "English", "Japanese", "Chinese (Simplified)", "Chinese (Traditional)"];
  const [showOptional, setShowOptional] = useState(false);
  return <section><div className="eyebrow">YOUR CONTEXT</div><h1 className="page-title">Make Lingo<br /><em>yours.</em></h1><p className="lede">Your context helps the AI give advice that fits your actual life.</p><div className="form-card"><label>Native language<select value={profile.native} onChange={(event) => update("native", event.target.value)}>{languages.map((language) => <option key={language}>{language}</option>)}</select></label><label>Language I&apos;m learning<select value={profile.learning} onChange={(event) => update("learning", event.target.value)}>{languages.map((language) => <option key={language}>{language}</option>)}</select></label><label>Destination country<input value={profile.country} onChange={(event) => update("country", event.target.value)} placeholder="e.g. Japan" /></label><label>Reason for travel <span className="optional-label">optional</span><input value={profile.reason} onChange={(event) => update("reason", event.target.value)} placeholder="e.g. university exchange" /></label><label>Language level<select value={profile.level} onChange={(event) => update("level", event.target.value)}><option>Beginner</option><option>Intermediate</option><option>Advanced</option></select></label></div><button className="optional-toggle" type="button" aria-expanded={showOptional} onClick={() => setShowOptional((value) => !value)}><span>Optional settings</span><span className="optional-toggle-icon">{showOptional ? "−" : "+"}</span></button>{showOptional && <div className="form-card optional-settings"><label>Nationality <span className="optional-label">optional</span><input value={profile.nationality} onChange={(event) => update("nationality", event.target.value)} /></label><label>Age <span className="optional-label">optional</span><input value={profile.age} onChange={(event) => update("age", event.target.value)} inputMode="numeric" /></label><label>Occupation <span className="optional-label">optional</span><input value={profile.occupation} onChange={(event) => update("occupation", event.target.value)} /></label><label>Personal note <span className="optional-label">optional</span><textarea value={profile.note} onChange={(event) => update("note", event.target.value)} placeholder="Allergies, university, accessibility needs..." rows={3} /></label><label>Feedback to improve Lingo <span className="optional-label">optional</span><textarea value={profile.feedback} onChange={(event) => update("feedback", event.target.value)} placeholder="What should Lingo do better?" rows={3} /></label></div>}<button className="primary-button full-button" onClick={onSave}>Save context <span>→</span></button></section>;
}
