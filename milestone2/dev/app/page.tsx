"use client";

import { useEffect, useMemo, useRef, useState } from "react";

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
  date: "Today",
  source: "ラーメン 900円\nおすすめは何ですか？",
  translation: "Ramen — ¥900\nWhat do you recommend?",
  advice: ["Point to the item you want and say “これを一つお願いします” (one of these, please).", "Most ramen shops expect payment at the counter or at a ticket machine before eating.", "You can ask for less spicy with “辛くないものはありますか？”"],
  phrases: samplePhrases,
  messages: [{ role: "ai", text: "I spotted a ramen menu. The staff will understand simple, polite phrases — you’ve got this!" }]
};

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
      if (parsed.encounters?.length) setEncounters(parsed.encounters);
    }
  }, []);
  useEffect(() => {
    localStorage.setItem("lingo-state", JSON.stringify({ profile, encounters }));
  }, [profile, encounters]);

  const phrases = useMemo(() => encounters.flatMap((item) => item.phrases), [encounters]);
  const currentPhrase = phrases[learnIndex % Math.max(phrases.length, 1)] ?? samplePhrases[0];

  function showToast(message: string) {
    setToast(message);
    window.setTimeout(() => setToast(""), 2400);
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
          date: "Just now",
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
          {screen === "translate" && <Translate active={active} input={input} setInput={setInput} scenario={scenario} setScenario={setScenario} loading={loading} onCreate={createTranslation} question={question} setQuestion={setQuestion} onAsk={askFollowUp} onBack={() => setScreen("history")} onNew={startNewTranslation} error={error} profile={profile} onOpenProfile={() => setScreen("profile")} />}
          {screen === "history" && <History encounters={encounters} onOpen={openEncounter} />}
          {screen === "learn" && <Learn phrase={currentPhrase} revealed={revealed} setRevealed={setRevealed} onNext={() => { setLearnIndex((value) => value + 1); setRevealed(false); }} onDone={() => showToast("Nice work — phrase marked as learned")} />}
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
function Translate({ active, input, setInput, scenario, setScenario, loading, onCreate, question, setQuestion, onAsk, onBack, onNew, error, profile, onOpenProfile }: { active: Encounter | null; input: string; setInput: (value: string) => void; scenario: Scenario; setScenario: (value: Scenario) => void; loading: boolean; onCreate: () => void; question: string; setQuestion: (value: string) => void; onAsk: () => void; onBack: () => void; onNew: () => void; error: string; profile: Profile; onOpenProfile: () => void }) {
  if (!active) return <TranslateHome input={input} setInput={setInput} scenario={scenario} setScenario={setScenario} loading={loading} onCreate={onCreate} error={error} profile={profile} onOpenProfile={onOpenProfile} />;
  return <section><div className="result-toolbar"><button className="back-button" onClick={onBack}>← All encounters</button><button className="new-button" onClick={onNew}>＋ New translation</button></div><div className="result-heading"><div><div className="eyebrow">{active.scenario.toUpperCase()}</div><h1 className="page-title">{active.title}</h1></div><span className="confidence">AI · live</span></div>{error && <div className="error-banner">{error}</div>}<div className="source-card"><div className="source-label">ORIGINAL</div><p>{active.source}</p></div><div className="result-card"><div className="result-label">IN PLAIN ENGLISH <span>✦ AI</span></div><p className="translation">{active.translation}</p><div className="advice-block"><strong>What to do next</strong>{active.advice.map((item) => <p key={item}><span>✓</span>{item}</p>)}</div></div><div className="chat-block"><div className="section-heading"><h2>Ask a follow-up</h2><span className="sparkle">✦</span></div>{active.messages.map((message, index) => <div className={`message ${message.role}`} key={`${message.text}-${index}`}>{message.text}</div>)}<div className="chat-input"><input value={question} onChange={(event) => setQuestion(event.target.value)} onKeyDown={(event) => event.key === "Enter" && onAsk()} placeholder="e.g. How do I ask for less spicy?" /><button onClick={onAsk}>↑</button></div></div></section>;
}
function History({ encounters, onOpen }: { encounters: Encounter[]; onOpen: (item: Encounter) => void }) {
  return <section><div className="eyebrow">YOUR JOURNEY</div><h1 className="page-title">Encounter<br /><em>history</em></h1><p className="lede">Every confusing moment becomes something you can use next time.</p><div className="timeline">{encounters.map((item, index) => <button className="history-row" key={item.id} onClick={() => onOpen(item)}><span className="timeline-dot">{index === 0 ? "✦" : "•"}</span><span><small>{item.date} · {item.scenario}</small><strong>{item.title}</strong><em>{item.translation.split("\n")[0]}</em></span><b>›</b></button>)}</div></section>;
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

// Short labels for the language pair chip; unknown languages fall back to their full name.
const languageShortNames: Record<string, string> = {
  "Chinese (Traditional)": "繁中",
  "Chinese (Simplified)": "简中",
  Japanese: "日本語",
  English: "EN",
  Czech: "CS",
  German: "DE"
};

function shortLanguageName(language: string) {
  return languageShortNames[language] ?? language;
}

// Icon of each scenario in the "How should AI help?" menu and the explanation shown under (i).
const scenarioDetails: Record<Scenario, { icon: string; whenToUse: string }> = {
  Auto: { icon: "✦", whenToUse: "Not sure? AI detects the situation and picks the best help." },
  "Menu & ordering": { icon: "🍜", whenToUse: "At a restaurant or food stall. Explains dishes and helps you order." },
  "Step-by-step": { icon: "①", whenToUse: "Machines, forms or instructions. Walks you through each step." },
  Shopping: { icon: "🛍", whenToUse: "In a shop. Explains labels, prices and products." }
};

// Top row of the camera-first Translate home: help mode menu, language pair, profile.
function TranslateTopBar({ scenario, setScenario, profile, onOpenProfile }: { scenario: Scenario; setScenario: (value: Scenario) => void; profile: Profile; onOpenProfile: () => void }) {
  const [menuOpen, setMenuOpen] = useState(false);
  const [infoOpen, setInfoOpen] = useState(false);

  function closeMenu() {
    setMenuOpen(false);
    setInfoOpen(false);
  }
  function chooseScenario(item: Scenario) {
    setScenario(item);
    closeMenu();
  }

  return (
    <div className="camera-topbar">
      <button className="mode-button" type="button" aria-label="How should AI help?" aria-expanded={menuOpen} onClick={() => setMenuOpen((open) => !open)}>
        <span className="mode-icon">✦</span>
        {scenario}
        <span className="mode-chevron">{menuOpen ? "▴" : "▾"}</span>
      </button>
      <span className="lang-chip">
        {shortLanguageName(profile.learning)} <span className="lang-swap">⇄</span> {shortLanguageName(profile.native)}
      </span>
      <button className="profile-button" type="button" aria-label="Open profile" onClick={onOpenProfile}>
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
          <circle cx="12" cy="8" r="4" />
          <path d="M4 21c0-4.4 3.6-8 8-8s8 3.6 8 8" />
        </svg>
      </button>
      {menuOpen && (
        <>
          {/* Invisible layer behind the menu: clicking outside the menu closes it. */}
          <div className="mode-menu-backdrop" onClick={closeMenu} />
          <div className="mode-menu" role="menu">
            <div className="mode-menu-header">
              <span className="mode-menu-title">HOW SHOULD AI HELP?</span>
              <button className={`info-button ${infoOpen ? "active" : ""}`} type="button" aria-label="What do the modes do?" aria-expanded={infoOpen} onClick={() => setInfoOpen((open) => !open)}>i</button>
            </div>
            {scenarios.map((item) => (
              <button key={item} className={`mode-option ${item === scenario ? "selected" : ""}`} type="button" role="menuitemradio" aria-checked={item === scenario} onClick={() => chooseScenario(item)}>
                <span className="mode-option-icon">{scenarioDetails[item].icon}</span>
                <strong className="mode-option-title">{item}</strong>
                {item === scenario && <span className="mode-option-check">✓</span>}
              </button>
            ))}
          </div>
          {infoOpen && (
            // Popup in the middle of the screen; clicking the dimmed area or "Got it" closes it.
            <div className="info-overlay" onClick={() => setInfoOpen(false)}>
              <div className="info-dialog" role="dialog" aria-modal="true" aria-labelledby="mode-info-title" onClick={(event) => event.stopPropagation()}>
                <h2 id="mode-info-title">How should AI help?</h2>
                <ul>
                  {scenarios.map((item) => <li key={item}><strong>{item}</strong> {scenarioDetails[item].whenToUse}</li>)}
                </ul>
                <button className="primary-button info-close" type="button" onClick={() => setInfoOpen(false)}>Got it</button>
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
}

type InputMode = "text" | "photo";
const inputModes: { mode: InputMode; label: string }[] = [
  { mode: "text", label: "Text" },
  { mode: "photo", label: "Photo" }
];

// Longer side of a photo in pixels. Phone photos are scaled down to this before use,
// which keeps them small and cheap to send to the AI while the text stays readable.
const maxPhotoSize = 1600;

// Draws an image or a video frame onto a canvas, scaled down to maxPhotoSize,
// and returns it as a JPEG data URL ("data:image/jpeg;base64,...").
function toResizedJpeg(source: CanvasImageSource, width: number, height: number) {
  const scale = Math.min(1, maxPhotoSize / Math.max(width, height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(width * scale);
  canvas.height = Math.round(height * scale);
  canvas.getContext("2d")?.drawImage(source, 0, 0, canvas.width, canvas.height);
  return canvas.toDataURL("image/jpeg", 0.85);
}

// Opens a photo file chosen by the user (gallery or the phone's camera app) as a resized JPEG.
function readPhotoFile(file: File) {
  return new Promise<string>((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const image = new Image();
    image.onload = () => {
      resolve(toResizedJpeg(image, image.naturalWidth, image.naturalHeight));
      URL.revokeObjectURL(url);
    };
    image.onerror = () => {
      reject(new Error("This file could not be opened as a photo."));
      URL.revokeObjectURL(url);
    };
    image.src = url;
  });
}

type CameraStatus = "starting" | "live" | "unavailable";

// Live back-camera stream for the viewfinder. Runs only while `active` is true and always
// stops the camera when it is no longer needed (mode switch, photo taken, screen left).
function useCamera(active: boolean) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const [status, setStatus] = useState<CameraStatus>("starting");

  useEffect(() => {
    if (!active) return;
    // The browser offers the camera only on secure pages (https:// or localhost).
    if (!navigator.mediaDevices?.getUserMedia) {
      console.warn("Camera not available: this page is not served over HTTPS or localhost.");
      setStatus("unavailable");
      return;
    }
    let stream: MediaStream | null = null;
    let cancelled = false;
    setStatus("starting");
    navigator.mediaDevices.getUserMedia({ video: { facingMode: "environment" }, audio: false })
      .then((result) => {
        // The user may have left the camera before it finished starting.
        if (cancelled) {
          result.getTracks().forEach((track) => track.stop());
          return;
        }
        stream = result;
        if (videoRef.current) videoRef.current.srcObject = result;
        setStatus("live");
      })
      .catch((reason: unknown) => {
        console.warn("Camera not available:", reason);
        if (!cancelled) setStatus("unavailable");
      });
    return () => {
      cancelled = true;
      stream?.getTracks().forEach((track) => track.stop());
    };
  }, [active]);

  return { videoRef, status };
}

// Camera-first Translate home. In photo mode the camera view fills the whole screen and the
// top bar and controls float over it. The input mode switch never moves; only the action row
// under it (shutter + gallery / Translate + retake / Translate + microphone) changes.
function TranslateHome({ input, setInput, scenario, setScenario, loading, onCreate, error, profile, onOpenProfile }: { input: string; setInput: (value: string) => void; scenario: Scenario; setScenario: (value: Scenario) => void; loading: boolean; onCreate: () => void; error: string; profile: Profile; onOpenProfile: () => void }) {
  const [inputMode, setInputMode] = useState<InputMode>("photo");
  const [photo, setPhoto] = useState("");
  const [photoError, setPhotoError] = useState("");
  const galleryInputRef = useRef<HTMLInputElement>(null);
  const cameraAppInputRef = useRef<HTMLInputElement>(null);
  const camera = useCamera(inputMode === "photo" && !photo);
  const shownError = photoError || error;

  function takePhoto() {
    const video = camera.videoRef.current;
    if (camera.status === "live" && video?.videoWidth) {
      setPhoto(toResizedJpeg(video, video.videoWidth, video.videoHeight));
      setPhotoError("");
    } else {
      // Fallback when the live camera is not available: open the phone's own camera app.
      cameraAppInputRef.current?.click();
    }
  }
  async function handlePhotoFile(event: React.ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = ""; // lets the user pick the same file again
    if (!file) return;
    try {
      setPhoto(await readPhotoFile(file));
      setPhotoError("");
    } catch (reason: unknown) {
      setPhotoError(reason instanceof Error ? reason.message : "The photo could not be opened.");
    }
  }

  return (
    <section className={`camera-home ${inputMode === "photo" ? "camera-mode" : ""}`}>
      {/* First in the HTML so the camera view is painted behind the top bar and controls;
          in text mode the CSS "order" property places it between them. */}
      <div className="capture-area">
        {inputMode === "photo" && (
          <div className="camera-view">
            {photo ? (
              <img className="photo-preview" src={photo} alt="Photo to translate" />
            ) : (
              <>
                <video ref={camera.videoRef} className="camera-video" autoPlay playsInline muted />
                {camera.status === "unavailable" && <p className="camera-message">Camera preview is not available. Tap the shutter to take a photo or choose one from your gallery.</p>}
              </>
            )}
          </div>
        )}
        {inputMode === "text" && (
          <div className="input-panel text-panel">
            <textarea value={input} onChange={(event) => setInput(event.target.value)} placeholder="e.g. Paste text from a menu..." />
            <button className="secondary-button" type="button" onClick={() => setInput("ラーメン 900円\nおすすめは何ですか？")}>＋ Use sample menu</button>
          </div>
        )}
      </div>

      <TranslateTopBar scenario={scenario} setScenario={setScenario} profile={profile} onOpenProfile={onOpenProfile} />
      {shownError && <div className="error-banner">{shownError}</div>}

      {/* Hidden file pickers, opened by the gallery button and by the shutter fallback. */}
      <input ref={galleryInputRef} type="file" accept="image/*" hidden onChange={handlePhotoFile} />
      <input ref={cameraAppInputRef} type="file" accept="image/*" capture="environment" hidden onChange={handlePhotoFile} />

      <div className="camera-controls">
        <div className="input-mode-switch" role="tablist" aria-label="Input type">
          {inputModes.map((item) => (
            <button key={item.mode} className={`input-mode-button ${item.mode === inputMode ? "active" : ""}`} type="button" role="tab" aria-selected={item.mode === inputMode} onClick={() => setInputMode(item.mode)}>
              {item.label}
            </button>
          ))}
        </div>

        {/* The key re-creates this row whenever its content changes, so its slide-in animation replays. */}
        <div className="primary-action" key={inputMode === "photo" && photo ? "preview" : inputMode}>
          {inputMode === "photo" && !photo && (
            <>
              <button className="shutter-button" type="button" aria-label="Take photo" onClick={takePhoto} />
              <button className="side-action-button" type="button" aria-label="Choose from gallery" onClick={() => galleryInputRef.current?.click()}>
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <rect x="3" y="3" width="18" height="18" rx="3" />
                  <circle cx="9" cy="9" r="2" />
                  <path d="M21 15l-5-5L5 21" />
                </svg>
              </button>
            </>
          )}
          {inputMode === "photo" && photo && (
            <>
              {/* Sending the photo to the AI comes in a later step (needs an API change). */}
              <button className="primary-button translate-button" type="button" disabled title="Photo translation comes in the next step">
                Translate →
              </button>
              <button className="side-action-button" type="button" aria-label="Retake photo" onClick={() => setPhoto("")}>
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <path d="M3 12a9 9 0 1 0 3-6.7L3 8" />
                  <path d="M3 3v5h5" />
                </svg>
              </button>
            </>
          )}
          {inputMode === "text" && (
            <>
              <button className="primary-button translate-button" type="button" onClick={onCreate} disabled={loading || !input.trim()}>
                {loading ? "Thinking..." : "Translate →"}
              </button>
              {/* Dictation into the text field comes in a later step. */}
              <button className="side-action-button" type="button" aria-label="Dictate text (coming soon)" disabled>
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <rect x="9" y="3" width="6" height="11" rx="3" />
                  <path d="M5 11a7 7 0 0 0 14 0M12 18v3" />
                </svg>
              </button>
            </>
          )}
        </div>
      </div>
    </section>
  );
}
