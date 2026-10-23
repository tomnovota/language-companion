"use client";

// Camera-first home of the Translate screen: help mode menu, language pair, profile shortcut,
// live camera with photo preview, and text input.

import { useEffect, useRef, useState } from "react";
import { ArrowIcon, BookmarkIcon, CardsIcon, GalleryIcon, MicIcon, ProfileIcon, RetakeIcon, SearchIcon } from "./Icons";
import type { LanguagePair, Profile, Scenario } from "../page";

// Languages offered in the language picker, with the short label shown in the chip.
// The six profile languages must stay in the list; the AI can translate all of them.
const languageShortNames: Record<string, string> = {
  Arabic: "AR",
  "Chinese (Simplified)": "简中",
  "Chinese (Traditional)": "繁中",
  Czech: "CS",
  Dutch: "NL",
  English: "EN",
  Filipino: "FIL",
  French: "FR",
  German: "DE",
  Greek: "EL",
  Hebrew: "HE",
  Hindi: "HI",
  Indonesian: "ID",
  Italian: "IT",
  Japanese: "日本語",
  Korean: "한국어",
  Malay: "MS",
  Polish: "PL",
  Portuguese: "PT",
  Russian: "RU",
  Spanish: "ES",
  Swedish: "SV",
  Thai: "ไทย",
  Turkish: "TR",
  Ukrainian: "UK",
  Vietnamese: "VI"
};
const pickerLanguages = Object.keys(languageShortNames);

// "Translate from" value that lets the AI find out which language the text is in.
const detectLanguage = "Detect";

// Short label for the chip; unknown languages fall back to their full name.
function shortLanguageName(language: string) {
  if (language === detectLanguage) return "Auto";
  return languageShortNames[language] ?? language;
}

// Languages the learner picked recently, remembered in this browser for the "Recent" list.
// Browser storage can be blocked (private mode), so it is only a convenience.
const recentLanguagesKey = "lingo-recent-languages";
function readRecentLanguages(): string[] {
  try {
    const saved = JSON.parse(localStorage.getItem(recentLanguagesKey) ?? "[]");
    return Array.isArray(saved) ? saved.filter((item): item is string => typeof item === "string") : [];
  } catch {
    return [];
  }
}
function rememberRecentLanguage(language: string) {
  try {
    localStorage.setItem(recentLanguagesKey, JSON.stringify([language, ...readRecentLanguages().filter((item) => item !== language)].slice(0, 6)));
  } catch {
    // ignore: the list is only a convenience
  }
}

// Icon of each scenario in the "How should AI help?" menu and the explanation shown under (i).
const scenarioDetails: Record<Scenario, { icon: string; whenToUse: string }> = {
  Auto: { icon: "✦", whenToUse: "Not sure? AI detects the situation and picks the best help." },
  "Just translate": { icon: "文", whenToUse: "Fast, accurate translation with the original text kept." },
  "What should I do?": { icon: "?", whenToUse: "Explains the situation and what to do, step by step." },
  "Recommend for me": { icon: "☆", whenToUse: "Suggestions that fit your profile, like diet, allergies or budget." },
  "Help me say it": { icon: "❝", whenToUse: "Prepares a phrase you can say or show to staff." },
  "Custom prompt": { icon: "✎", whenToUse: "Tell the AI in your own words what you need." }
};

// Preset modes in the order they appear in the menu (taken from scenarioDetails above).
// "Custom prompt" is shown separately at the bottom of the menu, because it opens a text field.
const scenarioOptions = (Object.keys(scenarioDetails) as Scenario[]).filter((item) => item !== "Custom prompt");

// Longest custom instruction (same limit as on the server).
const maxCustomPromptLength = 300;

// Bubble under the language chip for choosing one side of the pair: search, recent languages,
// then all languages. "Detect automatically" is offered only for the "from" side.
function LanguagePicker({ side, selected, query, setQuery, recent, onChoose, onReset, resetLabel, onClose }: { side: "from" | "to"; selected: string; query: string; setQuery: (value: string) => void; recent: string[]; onChoose: (language: string) => void; onReset?: () => void; resetLabel: string; onClose: () => void }) {
  const search = query.trim().toLowerCase();
  const matches = (language: string) => language.toLowerCase().includes(search) || shortLanguageName(language).toLowerCase().includes(search);
  const recentLanguages = Array.from(new Set(recent)).filter((language) => language !== detectLanguage).slice(0, 4);
  const allLanguages = [...(side === "from" ? [detectLanguage] : []), ...pickerLanguages].filter((language) => !search || matches(language));

  const row = (language: string) => (
    <button key={language} className={`language-row ${language === selected ? "selected" : ""}`} type="button" onClick={() => onChoose(language)}>
      <span className="language-short">{language === detectLanguage ? "✦" : shortLanguageName(language)}</span>
      <span className="language-name">{language === detectLanguage ? "Detect automatically" : language}</span>
      {language === selected && <span className="mode-option-check">✓</span>}
    </button>
  );

  return (
    <>
      {/* Invisible layer behind the bubble: clicking outside closes it. */}
      <div className="mode-menu-backdrop" onClick={onClose} />
      <div className={`language-picker side-${side}`} role="dialog" aria-label={side === "from" ? "Translate from" : "Translate into"}>
        <div className="language-picker-title">{side === "from" ? "TRANSLATE FROM" : "TRANSLATE INTO"}</div>
        <label className="language-search">
          <SearchIcon />
          <input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search language…" aria-label="Search language" />
        </label>
        <div className="language-list">
          {!search && (
            <>
              <div className="language-section">RECENT</div>
              {recentLanguages.map(row)}
              <div className="language-section">ALL LANGUAGES</div>
            </>
          )}
          {allLanguages.map(row)}
          {allLanguages.length === 0 && <p className="language-empty">No language found.</p>}
        </div>
        {onReset && <button className="language-reset" type="button" onClick={onReset}>↺ Back to my profile ({resetLabel})</button>}
      </div>
    </>
  );
}

// Top row of the camera-first Translate home: help mode menu, language pair, profile.
function TranslateTopBar({ scenario, setScenario, customPrompt, setCustomPrompt, languagePair, setLanguagePair, profile, onOpenProfile }: { scenario: Scenario; setScenario: (value: Scenario) => void; customPrompt: string; setCustomPrompt: (value: string) => void; languagePair: LanguagePair; setLanguagePair: (value: LanguagePair | null) => void; profile: Profile; onOpenProfile: () => void }) {
  const [menuOpen, setMenuOpen] = useState(false);
  const [languagePicker, setLanguagePicker] = useState<"from" | "to" | null>(null); // which side of the pair is being chosen
  const [languageQuery, setLanguageQuery] = useState("");
  const [infoOpen, setInfoOpen] = useState(false);
  const [customSheetOpen, setCustomSheetOpen] = useState(false);
  const [customSheetClosing, setCustomSheetClosing] = useState(false); // plays the slide-down animation before the sheet is removed
  const [customDraft, setCustomDraft] = useState("");
  const swipeStartY = useRef(0);

  function closeMenu() {
    setMenuOpen(false);
    setInfoOpen(false);
  }
  function chooseScenario(item: Scenario) {
    setScenario(item);
    closeMenu();
  }
  function openCustomSheet() {
    setCustomDraft(customPrompt);
    closeMenu();
    setCustomSheetOpen(true);
  }
  function closeCustomSheet() {
    setCustomSheetClosing(true);
  }
  const pairChanged = languagePair.from !== profile.learning || languagePair.to !== profile.native;

  function openLanguagePicker(side: "from" | "to") {
    closeMenu();
    setLanguageQuery("");
    setLanguagePicker((open) => (open === side ? null : side));
  }
  // Saves a new pair; the same pair as in the profile is stored as null ("follow the profile").
  function changePair(pair: LanguagePair) {
    setLanguagePair(pair.from === profile.learning && pair.to === profile.native ? null : pair);
  }
  // Choosing the language that is already on the other side swaps the pair, as in Google Translate.
  function chooseLanguage(side: "from" | "to", language: string) {
    const other = side === "from" ? languagePair.to : languagePair.from;
    if (language === other) changePair({ from: languagePair.to, to: languagePair.from });
    else changePair(side === "from" ? { from: language, to: languagePair.to } : { from: languagePair.from, to: language });
    if (language !== detectLanguage) rememberRecentLanguage(language);
    setLanguagePicker(null);
  }

  function applyCustomPrompt() {
    setCustomPrompt(customDraft.trim());
    setScenario("Custom prompt");
    closeCustomSheet();
  }

  return (
    <div className="camera-topbar">
      <button className="mode-button" type="button" aria-label="How should AI help?" aria-expanded={menuOpen} onClick={() => { setLanguagePicker(null); setMenuOpen((open) => !open); }}>
        <span className="mode-icon">{scenario === "Custom prompt" ? "✎" : "✦"}</span>
        {scenario === "Custom prompt" ? "Custom" : scenario}
        <span className="mode-chevron">{menuOpen ? "▴" : "▾"}</span>
      </button>
      {/* Language pair: tap the left or the right language to choose another one. */}
      <div className={`lang-chip ${pairChanged ? "changed" : ""}`}>
        <button className={`lang-part ${languagePicker === "from" ? "open" : ""}`} type="button" aria-label={`Translate from ${languagePair.from}`} aria-expanded={languagePicker === "from"} onClick={() => openLanguagePicker("from")}>{shortLanguageName(languagePair.from)}</button>
        <span className="lang-swap" aria-hidden="true">⇄</span>
        <button className={`lang-part ${languagePicker === "to" ? "open" : ""}`} type="button" aria-label={`Translate into ${languagePair.to}`} aria-expanded={languagePicker === "to"} onClick={() => openLanguagePicker("to")}>{shortLanguageName(languagePair.to)}</button>
      </div>
      {languagePicker && (
        <LanguagePicker
          side={languagePicker}
          selected={languagePair[languagePicker]}
          query={languageQuery}
          setQuery={setLanguageQuery}
          recent={[profile.learning, profile.native, ...readRecentLanguages()]}
          onChoose={(language) => chooseLanguage(languagePicker, language)}
          onReset={pairChanged ? () => { setLanguagePair(null); setLanguagePicker(null); } : undefined}
          resetLabel={`${shortLanguageName(profile.learning)} ⇄ ${shortLanguageName(profile.native)}`}
          onClose={() => setLanguagePicker(null)}
        />
      )}
      <button className="profile-button" type="button" aria-label="Open profile" onClick={onOpenProfile}>
        <ProfileIcon size={20} />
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
            {scenarioOptions.map((item) => (
              <button key={item} className={`mode-option ${item === scenario ? "selected" : ""}`} type="button" role="menuitemradio" aria-checked={item === scenario} onClick={() => chooseScenario(item)}>
                <span className="mode-option-icon">{scenarioDetails[item].icon}</span>
                <strong className="mode-option-title">{item}</strong>
                {item === scenario && <span className="mode-option-check">✓</span>}
              </button>
            ))}
            <div className="mode-menu-divider" />
            <button className={`mode-option ${scenario === "Custom prompt" ? "selected" : ""}`} type="button" role="menuitemradio" aria-checked={scenario === "Custom prompt"} onClick={openCustomSheet}>
              <span className="mode-option-icon custom-icon">＋</span>
              <span className="mode-option-title">
                <strong>Custom prompt</strong>
                {scenario === "Custom prompt" && <small>{customPrompt}</small>}
              </span>
              {scenario === "Custom prompt" && <span className="mode-option-check">✓</span>}
            </button>
          </div>
          {infoOpen && (
            // Popup in the middle of the screen; clicking the dimmed area or "Got it" closes it.
            <div className="info-overlay" onClick={() => setInfoOpen(false)}>
              <div className="info-dialog" role="dialog" aria-modal="true" aria-labelledby="mode-info-title" onClick={(event) => event.stopPropagation()}>
                <h2 id="mode-info-title">How should AI help?</h2>
                <ul>
                  {(Object.keys(scenarioDetails) as Scenario[]).map((item) => <li key={item}><strong>{item}</strong> {scenarioDetails[item].whenToUse}</li>)}
                </ul>
                <button className="primary-button info-close" type="button" onClick={() => setInfoOpen(false)}>Got it</button>
              </div>
            </div>
          )}
        </>
      )}
      {customSheetOpen && (
        // Bottom sheet for the custom prompt. It closes by tapping the dimmed area, swiping the
        // top part down or Escape; the sheet is removed when its closing animation ends.
        <div className={`sheet-overlay ${customSheetClosing ? "closing" : ""}`} onClick={closeCustomSheet}>
          <div
            className="bottom-sheet"
            role="dialog"
            aria-modal="true"
            aria-labelledby="custom-prompt-title"
            onClick={(event) => event.stopPropagation()}
            onKeyDown={(event) => event.key === "Escape" && closeCustomSheet()}
            onAnimationEnd={(event) => {
              if (event.target !== event.currentTarget || !customSheetClosing) return;
              setCustomSheetOpen(false);
              setCustomSheetClosing(false);
            }}
          >
            <div
              className="sheet-header"
              onTouchStart={(event) => { swipeStartY.current = event.touches[0].clientY; }}
              onTouchEnd={(event) => { if (event.changedTouches[0].clientY - swipeStartY.current > 60) closeCustomSheet(); }}
            >
              <span className="sheet-handle" aria-hidden="true" />
              <h2 id="custom-prompt-title">What should the AI do?</h2>
            </div>
            <textarea value={customDraft} onChange={(event) => setCustomDraft(event.target.value)} maxLength={maxCustomPromptLength} rows={3} placeholder="e.g. Which items are the cheapest?" autoFocus />
            <button className="primary-button sheet-use" type="button" onClick={applyCustomPrompt} disabled={!customDraft.trim()}>Use this prompt</button>
          </div>
        </div>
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

// TEXT / PHOTO switch: a glass pill with a green thumb that slides to the chosen mode.
// Tap an option, or drag the thumb left or right; on release it snaps to the nearer option.
function InputModeSwitch({ inputMode, setInputMode }: { inputMode: InputMode; setInputMode: (value: InputMode) => void }) {
  const switchRef = useRef<HTMLDivElement>(null);
  const dragStartX = useRef<number | null>(null);
  const [dragOffset, setDragOffset] = useState<number | null>(null); // px the thumb is dragged; null = not dragging
  const activeIndex = inputModes.findIndex((item) => item.mode === inputMode);

  function optionWidth() {
    return (switchRef.current?.clientWidth ?? 0) / inputModes.length;
  }
  function handlePointerDown(event: React.PointerEvent<HTMLDivElement>) {
    dragStartX.current = event.clientX;
  }
  function handlePointerMove(event: React.PointerEvent<HTMLDivElement>) {
    if (dragStartX.current === null) return;
    const moved = event.clientX - dragStartX.current;
    // Small movements are still a tap, so the option buttons get their normal click.
    if (dragOffset === null && Math.abs(moved) < 6) return;
    if (dragOffset === null) switchRef.current?.setPointerCapture(event.pointerId);
    const width = optionWidth();
    setDragOffset(Math.max(-activeIndex * width, Math.min((inputModes.length - 1 - activeIndex) * width, moved)));
  }
  function handlePointerUp() {
    if (dragOffset !== null) {
      const index = Math.round(activeIndex + dragOffset / optionWidth());
      setInputMode(inputModes[Math.max(0, Math.min(inputModes.length - 1, index))].mode);
    }
    dragStartX.current = null;
    setDragOffset(null);
  }

  return (
    <div
      ref={switchRef}
      className="input-mode-switch"
      role="tablist"
      aria-label="Input type"
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUp}
      onPointerCancel={handlePointerUp}
    >
      <span
        className={`input-mode-thumb ${dragOffset !== null ? "dragging" : ""}`}
        style={{ transform: `translateX(calc(${activeIndex * 100}% + ${dragOffset ?? 0}px))` }}
        aria-hidden="true"
      />
      {inputModes.map((item) => (
        <button key={item.mode} className={`input-mode-button ${item.mode === inputMode ? "active" : ""}`} type="button" role="tab" aria-selected={item.mode === inputMode} onClick={() => setInputMode(item.mode)}>
          {item.label}
        </button>
      ))}
    </div>
  );
}

// Minimal types for the browser's speech recognition (Web Speech API), which TypeScript does not ship.
type SpeechRecognitionLike = {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  start: () => void;
  stop: () => void;
  abort: () => void;
  onresult: ((event: { results: ArrayLike<{ 0: { transcript: string } }> }) => void) | null;
  onerror: ((event: { error: string }) => void) | null;
  onend: (() => void) | null;
};
type SpeechRecognitionConstructor = new () => SpeechRecognitionLike;

// Chrome and Safari offer it under the "webkit" name; Firefox does not offer it at all.
function getSpeechRecognition() {
  const speechWindow = window as unknown as { SpeechRecognition?: SpeechRecognitionConstructor; webkitSpeechRecognition?: SpeechRecognitionConstructor };
  return speechWindow.SpeechRecognition ?? speechWindow.webkitSpeechRecognition;
}

// Profile languages mapped to the language codes the speech recognition understands.
const speechLanguageCodes: Record<string, string> = {
  English: "en-US",
  Czech: "cs-CZ",
  German: "de-DE",
  Japanese: "ja-JP",
  "Chinese (Simplified)": "zh-CN",
  "Chinese (Traditional)": "zh-TW"
};

// Messages for the speech recognition error codes the user can do something about.
const dictationErrorMessages: Record<string, string> = {
  "not-allowed": "Microphone access is blocked. Allow it in the browser settings.",
  "service-not-allowed": "Voice input is turned off in this browser. On iPhone, turn on Dictation in Settings > General > Keyboard.",
  "audio-capture": "No microphone was found.",
  network: "Voice input could not reach the speech service. It needs an internet connection and works in Chrome and Safari, not in every browser.",
  "language-not-supported": "Voice input does not support this language in this browser."
};

// Dictation into the text field. The browser does not detect the language by itself, so start()
// gets one of the profile languages. Spoken text is added after the text already in the field.
// Runs only while `active` is true (text mode) and always stops the microphone when it is not.
function useDictation(active: boolean, input: string, setInput: (value: string) => void) {
  const recognitionRef = useRef<SpeechRecognitionLike | null>(null);
  const inputRef = useRef(input);
  const [listeningLanguage, setListeningLanguage] = useState<string | null>(null); // null = not listening
  const [error, setError] = useState("");

  useEffect(() => {
    inputRef.current = input;
  }, [input]);

  function start(language: string) {
    const Recognition = getSpeechRecognition();
    if (!Recognition) {
      setError("Voice input is not supported in this browser. Try Chrome or Safari.");
      return;
    }
    recognitionRef.current?.abort(); // switching the language restarts the recognition
    const recognition = new Recognition();
    recognition.lang = speechLanguageCodes[language] ?? "en-US";
    recognition.continuous = true;
    recognition.interimResults = true; // show words while the user is still speaking
    const textBefore = inputRef.current.trim() ? `${inputRef.current.trimEnd()} ` : "";
    recognition.onresult = (event) => {
      let spoken = "";
      for (let index = 0; index < event.results.length; index++) spoken += event.results[index][0].transcript;
      setInput(textBefore + spoken);
    };
    recognition.onerror = (event) => {
      console.warn("Voice input error:", event.error);
      if (recognitionRef.current === recognition) finish();
      if (event.error === "no-speech" || event.error === "aborted") return;
      setError(dictationErrorMessages[event.error] ?? `Voice input stopped because of an error (${event.error}). Please try again.`);
    };
    recognition.onend = () => {
      // Ignore the end of an old recognition that was replaced or already stopped.
      if (recognitionRef.current === recognition) finish();
    };
    recognitionRef.current = recognition;
    setError("");
    setListeningLanguage(language);
    recognition.start();
  }
  // Resets the UI right away. Some browsers (Safari on iPhone) do not always report the end
  // of the recognition, so the app does not wait for it.
  function finish() {
    recognitionRef.current = null;
    setListeningLanguage(null);
  }
  function stop() {
    const recognition = recognitionRef.current;
    finish();
    recognition?.stop(); // words still being recognized are added to the field when they arrive
  }

  useEffect(() => {
    if (!active) recognitionRef.current?.abort();
  }, [active]);
  useEffect(() => () => recognitionRef.current?.abort(), []);

  return { listeningLanguage, error, start, stop };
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
// top bar and controls float over it. The bottom bar is the app navigation, but its middle
// button is the shutter (photo) or the send button (text), with gallery / retake / microphone next to it.
export function TranslateHome({ input, setInput, scenario, setScenario, customPrompt, setCustomPrompt, languagePair, setLanguagePair, loading, onCreate, error, profile, onOpenProfile, onOpenSaved, onOpenLearn }: { input: string; setInput: (value: string) => void; scenario: Scenario; setScenario: (value: Scenario) => void; customPrompt: string; setCustomPrompt: (value: string) => void; languagePair: LanguagePair; setLanguagePair: (value: LanguagePair | null) => void; loading: boolean; onCreate: (photo?: string) => void; error: string; profile: Profile; onOpenProfile: () => void; onOpenSaved: () => void; onOpenLearn: () => void }) {
  const [inputMode, setInputMode] = useState<InputMode>("photo");
  const [photo, setPhoto] = useState("");
  const [photoError, setPhotoError] = useState("");
  const galleryInputRef = useRef<HTMLInputElement>(null);
  const cameraAppInputRef = useRef<HTMLInputElement>(null);
  const camera = useCamera(inputMode === "photo" && !photo);
  const dictation = useDictation(inputMode === "text", input, setInput);
  const shownError = photoError || dictation.error || error;

  function startDictation() {
    // "Help me say it" is about what the learner wants to say, so it starts in their own language.
    dictation.start(scenario === "Help me say it" ? profile.native : profile.learning);
  }
  function switchDictationLanguage() {
    if (dictation.listeningLanguage) dictation.start(dictation.listeningLanguage === profile.learning ? profile.native : profile.learning);
  }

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

  // What the middle button of the bar and the small button next to it do right now.
  const listening = inputMode === "text" && Boolean(dictation.listeningLanguage);
  let center: { kind: "shutter" | "send" | "busy" | "stop"; label: string; icon: React.ReactNode; onClick: () => void; disabled?: boolean };
  let side: { label: string; icon: React.ReactNode; onClick: () => void; disabled?: boolean } | null;
  if (inputMode === "photo" && !photo) {
    center = { kind: "shutter", label: "Take photo", icon: null, onClick: takePhoto };
    side = { label: "Choose from gallery", icon: <GalleryIcon size={22} />, onClick: () => galleryInputRef.current?.click() };
  } else if (inputMode === "photo") {
    center = { kind: loading ? "busy" : "send", label: "Translate photo", icon: <ArrowIcon size={28} />, onClick: () => onCreate(photo), disabled: loading };
    side = { label: "Retake photo", icon: <RetakeIcon size={22} />, onClick: () => setPhoto(""), disabled: loading };
  } else if (listening) {
    center = { kind: "stop", label: "Stop dictation", icon: <span className="stop-square" />, onClick: dictation.stop };
    side = null;
  } else {
    center = { kind: loading ? "busy" : "send", label: "Translate text", icon: <ArrowIcon size={28} />, onClick: () => onCreate(), disabled: loading || !input.trim() };
    side = { label: "Dictate text", icon: <MicIcon size={22} />, onClick: startDictation };
  }

  return (
    <section className={`camera-home ${inputMode === "photo" ? "camera-mode" : ""}`}>
      {/* First in the HTML so the camera view is painted behind the top bar and controls;
          in text mode the CSS "order" property places it between them. */}
      <div className="capture-area">
        {inputMode === "photo" && (
          <div className="camera-view">
            {photo ? (
              <>
                <img className="photo-preview" src={photo} alt="Photo to translate" />
                {loading && <p className="photo-reading">Reading the photo…</p>}
              </>
            ) : (
              <>
                <video ref={camera.videoRef} className="camera-video" autoPlay playsInline muted />
                {camera.status === "unavailable" && <p className="camera-message">Camera preview is not available. Tap the shutter to take a photo or choose one from your gallery.</p>}
              </>
            )}
          </div>
        )}
        {inputMode === "text" && (
          <div className={`input-panel text-panel ${dictation.listeningLanguage ? "listening" : ""}`}>
            <textarea value={input} onChange={(event) => setInput(event.target.value)} placeholder="e.g. Paste text from a menu..." />
            <button className="secondary-button" type="button" onClick={() => setInput("ラーメン 900円\nおすすめは何ですか？")}>＋ Use sample menu</button>
          </div>
        )}
      </div>

      <TranslateTopBar scenario={scenario} setScenario={setScenario} customPrompt={customPrompt} setCustomPrompt={setCustomPrompt} languagePair={languagePair} setLanguagePair={setLanguagePair} profile={profile} onOpenProfile={onOpenProfile} />
      {shownError && <div className="error-banner">{shownError}</div>}

      {/* Hidden file pickers, opened by the gallery button and by the shutter fallback. */}
      <input ref={galleryInputRef} type="file" accept="image/*" hidden onChange={handlePhotoFile} />
      <input ref={cameraAppInputRef} type="file" accept="image/*" capture="environment" hidden onChange={handlePhotoFile} />

      <div className="camera-controls">
        {listening ? (
          // While listening, the pill above the bar shows voice bars and the language switch.
          <div className="listening-pill" role="status" aria-label="Listening">
            <span className="voice-bars" aria-hidden="true"><span /><span /><span /><span /><span /></span>
            <button className="listening-language" type="button" aria-label="Switch dictation language" onClick={switchDictationLanguage}>
              <span className={dictation.listeningLanguage === profile.learning ? "active" : ""}>{shortLanguageName(profile.learning)}</span>
              {" ⇄ "}
              <span className={dictation.listeningLanguage === profile.native ? "active" : ""}>{shortLanguageName(profile.native)}</span>
            </button>
          </div>
        ) : (
          <InputModeSwitch inputMode={inputMode} setInputMode={setInputMode} />
        )}

        {/* This screen's own copy of the bottom navigation (the app's one is hidden here): the middle
            button is the shutter or the send button, the small button next to it changes with the mode.
            The keys re-create the buttons when their job changes, so their animation replays. */}
        <nav className="bottom-nav camera-nav" aria-label="Main navigation">
          <button className="nav-button nav-saved" type="button" onClick={onOpenSaved}><span><BookmarkIcon size={26} /></span>Saved</button>
          <button className={`nav-center active ${center.kind}`} key={center.kind} type="button" aria-label={center.label} onClick={center.onClick} disabled={center.disabled}>
            <span className="nav-center-circle">{center.icon}</span>
            <span className="nav-center-label" aria-hidden="true">Translate</span>
          </button>
          {side && (
            <button className="nav-side" key={side.label} type="button" aria-label={side.label} onClick={side.onClick} disabled={side.disabled}>
              {side.icon}
            </button>
          )}
          <button className="nav-button nav-learn" type="button" onClick={onOpenLearn}><span><CardsIcon size={26} /></span>Learn</button>
        </nav>
      </div>
    </section>
  );
}
