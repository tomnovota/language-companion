"use client";

// Camera-first home of the Translate screen: help mode menu, language pair, profile shortcut,
// live camera with photo preview, and text input.

import { useEffect, useRef, useState } from "react";
import type { Profile, Scenario } from "../page";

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

// Top row of the camera-first Translate home: help mode menu, language pair, profile.
function TranslateTopBar({ scenario, setScenario, customPrompt, setCustomPrompt, profile, onOpenProfile }: { scenario: Scenario; setScenario: (value: Scenario) => void; customPrompt: string; setCustomPrompt: (value: string) => void; profile: Profile; onOpenProfile: () => void }) {
  const [menuOpen, setMenuOpen] = useState(false);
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
  function applyCustomPrompt() {
    setCustomPrompt(customDraft.trim());
    setScenario("Custom prompt");
    closeCustomSheet();
  }

  return (
    <div className="camera-topbar">
      <button className="mode-button" type="button" aria-label="How should AI help?" aria-expanded={menuOpen} onClick={() => setMenuOpen((open) => !open)}>
        <span className="mode-icon">{scenario === "Custom prompt" ? "✎" : "✦"}</span>
        {scenario === "Custom prompt" ? "Custom" : scenario}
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
// top bar and controls float over it. The input mode switch never moves; only the action row
// above it (shutter + gallery / Translate + retake / Translate + microphone) changes.
export function TranslateHome({ input, setInput, scenario, setScenario, customPrompt, setCustomPrompt, loading, onCreate, error, profile, onOpenProfile }: { input: string; setInput: (value: string) => void; scenario: Scenario; setScenario: (value: Scenario) => void; customPrompt: string; setCustomPrompt: (value: string) => void; loading: boolean; onCreate: (photo?: string) => void; error: string; profile: Profile; onOpenProfile: () => void }) {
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

      <TranslateTopBar scenario={scenario} setScenario={setScenario} customPrompt={customPrompt} setCustomPrompt={setCustomPrompt} profile={profile} onOpenProfile={onOpenProfile} />
      {shownError && <div className="error-banner">{shownError}</div>}

      {/* Hidden file pickers, opened by the gallery button and by the shutter fallback. */}
      <input ref={galleryInputRef} type="file" accept="image/*" hidden onChange={handlePhotoFile} />
      <input ref={cameraAppInputRef} type="file" accept="image/*" capture="environment" hidden onChange={handlePhotoFile} />

      <div className="camera-controls">
        {/* The key re-creates this row whenever its content changes, so its slide-in animation replays. */}
        <div className="primary-action" key={inputMode === "photo" && photo ? "preview" : dictation.listeningLanguage ? "listening" : inputMode}>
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
              <button className="primary-button translate-button" type="button" onClick={() => onCreate(photo)} disabled={loading}>
                {loading ? "Thinking..." : "Translate →"}
              </button>
              <button className="side-action-button" type="button" aria-label="Retake photo" onClick={() => setPhoto("")} disabled={loading}>
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <path d="M3 12a9 9 0 1 0 3-6.7L3 8" />
                  <path d="M3 3v5h5" />
                </svg>
              </button>
            </>
          )}
          {inputMode === "text" && dictation.listeningLanguage && (
            // While listening, the row turns into one pill: voice bars, language switch, stop.
            <div className="listening-pill" role="status" aria-label="Listening">
              <span className="voice-bars" aria-hidden="true"><span /><span /><span /><span /><span /></span>
              <button className="listening-language" type="button" aria-label="Switch dictation language" onClick={switchDictationLanguage}>
                <span className={dictation.listeningLanguage === profile.learning ? "active" : ""}>{shortLanguageName(profile.learning)}</span>
                {" ⇄ "}
                <span className={dictation.listeningLanguage === profile.native ? "active" : ""}>{shortLanguageName(profile.native)}</span>
              </button>
              <button className="stop-button" type="button" aria-label="Stop dictation" onClick={dictation.stop}>■</button>
            </div>
          )}
          {inputMode === "text" && !dictation.listeningLanguage && (
            <>
              <button className="primary-button translate-button" type="button" onClick={() => onCreate()} disabled={loading || !input.trim()}>
                {loading ? "Thinking..." : "Translate →"}
              </button>
              <button className="side-action-button" type="button" aria-label="Dictate text" onClick={startDictation}>
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <rect x="9" y="3" width="6" height="11" rx="3" />
                  <path d="M5 11a7 7 0 0 0 14 0M12 18v3" />
                </svg>
              </button>
            </>
          )}
        </div>

        <InputModeSwitch inputMode={inputMode} setInputMode={setInputMode} />
      </div>
    </section>
  );
}
