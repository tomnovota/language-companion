"use client";

// Camera-first home of the Translate screen: help mode menu, language pair, profile shortcut,
// live camera that collects one or more photos, and the Conversate mode (spoken or typed, see Talk.tsx).

import { useEffect, useRef, useState } from "react";
import { ArrowIcon, BookmarkIcon, CameraIcon, CloseIcon, ConversationIcon, GalleryIcon, LearnIcon, MicIcon, ProfileIcon, SearchIcon } from "./Icons";
import { languageFlag, languageInfo, languageList } from "../places";
import { detectLanguage, maxCustomPromptLength, maxImages, maxPromptNameLength, maxSavedPrompts, scenarios, type Encounter, type LanguagePair, type Profile, type SavedPrompt, type Scenario } from "../contract";
import { photoFromBlob, readPhotoFile, toResizedJpeg } from "../photos";
import { useDictation } from "../speech";
import { TalkView, useTalk } from "./Talk";
import { useI18n, type I18n } from "../preferences";

// Languages offered in the language picker, shared with the profile (app/places.ts).
const pickerLanguages = languageList.map((language) => language.name);

// Short label for the chip; unknown languages fall back to their full name.
function shortLanguageName(language: string, t: I18n["t"]) {
  if (language === detectLanguage) return t("picker.autoShort");
  return languageInfo(language)?.short ?? language;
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

// Icon of each scenario in the "How should AI help?" menu, and the message key of its name
// ("scenario.<key>") and of the explanation shown under (i) ("scenario.<key>.hint"). The scenario
// itself stays English: it is stored with the encounter and sent to the AI.
export const scenarioDetails: Record<Scenario, { icon: string; key: "auto" | "translate" | "whatToDo" | "recommend" | "sayIt" | "custom" }> = {
  Auto: { icon: "✦", key: "auto" },
  "Just translate": { icon: "文", key: "translate" },
  "What should I do?": { icon: "?", key: "whatToDo" },
  "Recommend for me": { icon: "☆", key: "recommend" },
  "Help me say it": { icon: "❝", key: "sayIt" },
  "Custom prompt": { icon: "✎", key: "custom" }
};

/** The name of a help mode in the interface language. */
export function scenarioLabel(scenario: Scenario, t: I18n["t"]) {
  const details = scenarioDetails[scenario];
  return details ? t(`scenario.${details.key}`) : scenario;
}

// Preset modes in the order they appear in the menu (taken from the contract).
// "Custom prompt" is shown separately at the bottom of the menu, because it opens a text field.
const scenarioOptions = scenarios.filter((item) => item !== "Custom prompt");

// Bubble under the language chip for choosing one side of the pair: search, recent languages,
// then all languages. "Detect automatically" is offered only for the "from" side.
function LanguagePicker({ side, selected, query, setQuery, recent, onChoose, onReset, resetLabel, onClose }: { side: "from" | "to"; selected: string; query: string; setQuery: (value: string) => void; recent: string[]; onChoose: (language: string) => void; onReset?: () => void; resetLabel: string; onClose: () => void }) {
  const { t, upper, languageName } = useI18n();
  const nameOf = (language: string) => (language === detectLanguage ? t("picker.detect") : languageName(language));
  const search = query.trim().toLowerCase();
  const matches = (language: string) => `${language} ${nameOf(language)} ${shortLanguageName(language, t)} ${languageInfo(language)?.endonym ?? ""}`.toLowerCase().includes(search);
  const recentLanguages = Array.from(new Set(recent)).filter((language) => language !== detectLanguage).slice(0, 4);
  const allLanguages = [...(side === "from" ? [detectLanguage] : []), ...pickerLanguages].filter((language) => !search || matches(language));

  const row = (language: string) => (
    <button key={language} className={`language-row ${language === selected ? "selected" : ""}`} type="button" onClick={() => onChoose(language)}>
      <span className="language-short">{language === detectLanguage ? "✦" : <><span aria-hidden="true">{languageFlag(language)}</span> {shortLanguageName(language, t)}</>}</span>
      <span className="language-name">{nameOf(language)}</span>
      {language === selected && <span className="mode-option-check">✓</span>}
    </button>
  );

  return (
    <>
      {/* Invisible layer behind the bubble: clicking outside closes it. */}
      <div className="mode-menu-backdrop" onClick={onClose} />
      <div className={`language-picker side-${side}`} role="dialog" aria-label={side === "from" ? t("picker.from") : t("picker.into")}>
        <div className="language-picker-title">{upper(side === "from" ? t("picker.from") : t("picker.into"))}</div>
        <label className="language-search">
          <SearchIcon />
          <input value={query} onChange={(event) => setQuery(event.target.value)} placeholder={t("picker.search")} aria-label={t("picker.search")} />
        </label>
        <div className="language-list">
          {!search && (
            <>
              <div className="language-section">{upper(t("picker.recent"))}</div>
              {recentLanguages.map(row)}
              <div className="language-section">{upper(t("picker.all"))}</div>
            </>
          )}
          {allLanguages.map(row)}
          {allLanguages.length === 0 && <p className="language-empty">{t("picker.none")}</p>}
        </div>
        {onReset && <button className="language-reset" type="button" onClick={onReset}>{t("picker.reset", { pair: resetLabel })}</button>}
      </div>
    </>
  );
}

// Top row of the camera-first Translate home: help mode menu, language pair, profile.
function TranslateTopBar({ scenario, setScenario, customPrompt, setCustomPrompt, languagePair, setLanguagePair, profile, onOpenProfile, onSavePrompts }: { scenario: Scenario; setScenario: (value: Scenario) => void; customPrompt: string; setCustomPrompt: (value: string) => void; languagePair: LanguagePair; setLanguagePair: (value: LanguagePair | null) => void; profile: Profile; onOpenProfile: () => void; onSavePrompts: (prompts: SavedPrompt[]) => void }) {
  const { t, upper, languageName } = useI18n();
  const [menuOpen, setMenuOpen] = useState(false);
  const [languagePicker, setLanguagePicker] = useState<"from" | "to" | null>(null); // which side of the pair is being chosen
  const [languageQuery, setLanguageQuery] = useState("");
  const [infoOpen, setInfoOpen] = useState(false);
  const [customSheetOpen, setCustomSheetOpen] = useState(false);
  const [customSheetClosing, setCustomSheetClosing] = useState(false); // plays the slide-down animation before the sheet is removed
  const [customDraft, setCustomDraft] = useState("");
  const [customName, setCustomName] = useState("");
  const swipeStartY = useRef(0);
  const savedPrompts = profile.prompts ?? [];
  // The saved prompt in use, if the current custom prompt is one of them (its name is shown on the button).
  const activeSaved = scenario === "Custom prompt" ? savedPrompts.find((item) => item.text === customPrompt) : undefined;
  // The custom prompt can be dictated; instructions are given in the learner's own language.
  const promptDictation = useDictation(customSheetOpen, customDraft, setCustomDraft);

  function closeMenu() {
    setMenuOpen(false);
    setInfoOpen(false);
  }
  function chooseScenario(item: Scenario) {
    setScenario(item);
    closeMenu();
  }
  function openCustomSheet() {
    // An unsaved prompt in use is offered again for editing; a saved one starts a new prompt.
    setCustomDraft(scenario === "Custom prompt" && !activeSaved ? customPrompt : "");
    setCustomName("");
    closeMenu();
    setCustomSheetOpen(true);
  }
  function closeCustomSheet() {
    promptDictation.stop();
    setCustomSheetClosing(true);
  }
  function chooseSaved(item: SavedPrompt) {
    setCustomPrompt(item.text);
    setScenario("Custom prompt");
    closeMenu();
  }
  function deleteSaved(item: SavedPrompt) {
    onSavePrompts(savedPrompts.filter((saved) => saved.id !== item.id));
    if (activeSaved?.id === item.id) setScenario("Auto");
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
  // Saves the prompt under its name (a prompt with the same name is replaced) and uses it.
  function saveCustomPrompt() {
    const name = customName.trim();
    const text = customDraft.trim();
    if (!name || !text) return;
    const others = savedPrompts.filter((item) => item.name.toLowerCase() !== name.toLowerCase());
    onSavePrompts([{ id: `${Date.now()}`, name, text }, ...others].slice(0, maxSavedPrompts));
    applyCustomPrompt();
  }

  return (
    <div className="camera-topbar">
      <button className="mode-button" type="button" aria-label={t("mode.title")} aria-expanded={menuOpen} onClick={() => { setLanguagePicker(null); setMenuOpen((open) => !open); }}>
        <span className="mode-icon">{scenario === "Custom prompt" ? "✎" : "✦"}</span>
        <span className="mode-label">{scenario === "Custom prompt" ? activeSaved?.name ?? t("mode.customShort") : scenarioLabel(scenario, t)}</span>
        <span className="mode-chevron">{menuOpen ? "▴" : "▾"}</span>
      </button>
      {/* Language pair: tap the left or the right language to choose another one. */}
      <div className={`lang-chip ${pairChanged ? "changed" : ""}`}>
        <button className={`lang-part ${languagePicker === "from" ? "open" : ""}`} type="button" aria-label={t("picker.fromLanguage", { language: languagePair.from === detectLanguage ? t("picker.detect") : languageName(languagePair.from) })} aria-expanded={languagePicker === "from"} onClick={() => openLanguagePicker("from")}>{shortLanguageName(languagePair.from, t)}</button>
        <span className="lang-swap" aria-hidden="true">⇄</span>
        <button className={`lang-part ${languagePicker === "to" ? "open" : ""}`} type="button" aria-label={t("picker.intoLanguage", { language: languageName(languagePair.to) })} aria-expanded={languagePicker === "to"} onClick={() => openLanguagePicker("to")}>{shortLanguageName(languagePair.to, t)}</button>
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
          resetLabel={`${shortLanguageName(profile.learning, t)} ⇄ ${shortLanguageName(profile.native, t)}`}
          onClose={() => setLanguagePicker(null)}
        />
      )}
      <button className="profile-button" type="button" aria-label={t("nav.openProfile")} onClick={onOpenProfile}>
        <ProfileIcon size={20} />
      </button>
      {menuOpen && (
        <>
          {/* Invisible layer behind the menu: clicking outside the menu closes it. */}
          <div className="mode-menu-backdrop" onClick={closeMenu} />
          <div className="mode-menu" role="menu">
            <div className="mode-menu-header">
              <span className="mode-menu-title">{upper(t("mode.title"))}</span>
              <button className={`info-button ${infoOpen ? "active" : ""}`} type="button" aria-label={t("mode.info")} aria-expanded={infoOpen} onClick={() => setInfoOpen((open) => !open)}>i</button>
            </div>
            {scenarioOptions.map((item) => (
              <button key={item} className={`mode-option ${item === scenario ? "selected" : ""}`} type="button" role="menuitemradio" aria-checked={item === scenario} onClick={() => chooseScenario(item)}>
                <span className="mode-option-icon">{scenarioDetails[item].icon}</span>
                <strong className="mode-option-title">{scenarioLabel(item, t)}</strong>
                {item === scenario && <span className="mode-option-check">✓</span>}
              </button>
            ))}
            <div className="mode-menu-divider" />
            {savedPrompts.length > 0 && <div className="mode-menu-section">{upper(t("mode.savedTitle"))}</div>}
            {savedPrompts.map((item) => (
              <div key={item.id} className={`mode-option saved-prompt ${activeSaved?.id === item.id ? "selected" : ""}`}>
                <button className="saved-prompt-choose" type="button" role="menuitemradio" aria-checked={activeSaved?.id === item.id} onClick={() => chooseSaved(item)}>
                  <span className="mode-option-icon">✎</span>
                  <span className="mode-option-title">
                    <strong>{item.name}</strong>
                    <small>{item.text}</small>
                  </span>
                  {activeSaved?.id === item.id && <span className="mode-option-check">✓</span>}
                </button>
                <button className="saved-prompt-delete" type="button" aria-label={t("mode.deleteSaved", { name: item.name })} onClick={() => deleteSaved(item)}><CloseIcon size={14} /></button>
              </div>
            ))}
            <button className={`mode-option ${scenario === "Custom prompt" && !activeSaved ? "selected" : ""}`} type="button" role="menuitemradio" aria-checked={scenario === "Custom prompt" && !activeSaved} onClick={openCustomSheet}>
              <span className="mode-option-icon custom-icon">＋</span>
              <span className="mode-option-title">
                <strong>{scenarioLabel("Custom prompt", t)}</strong>
                {scenario === "Custom prompt" && !activeSaved && <small>{customPrompt}</small>}
              </span>
              {scenario === "Custom prompt" && !activeSaved && <span className="mode-option-check">✓</span>}
            </button>
          </div>
          {infoOpen && (
            // Popup in the middle of the screen; clicking the dimmed area or "Got it" closes it.
            <div className="info-overlay" onClick={() => setInfoOpen(false)}>
              <div className="info-dialog" role="dialog" aria-modal="true" aria-labelledby="mode-info-title" onClick={(event) => event.stopPropagation()}>
                <h2 id="mode-info-title">{t("mode.title")}</h2>
                <ul>
                  {(Object.keys(scenarioDetails) as Scenario[]).map((item) => <li key={item}><strong>{scenarioLabel(item, t)}</strong> {t(`scenario.${scenarioDetails[item].key}.hint`)}</li>)}
                </ul>
                <button className="primary-button info-close" type="button" onClick={() => setInfoOpen(false)}>{t("common.gotIt")}</button>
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
              <h2 id="custom-prompt-title">{t("mode.customTitle")}</h2>
            </div>
            <div className={`prompt-field ${promptDictation.listeningLanguage ? "listening" : ""}`}>
              <textarea value={customDraft} onChange={(event) => setCustomDraft(event.target.value)} maxLength={maxCustomPromptLength} rows={3} placeholder={promptDictation.listeningLanguage ? t("common.listening") : t("mode.customPlaceholder")} autoFocus />
              {promptDictation.listeningLanguage ? (
                <button className="prompt-mic active" type="button" aria-label={t("dictation.stop")} onClick={promptDictation.stop}><span className="stop-square" /></button>
              ) : (
                <button className="prompt-mic" type="button" aria-label={t("mode.customDictate")} onClick={() => promptDictation.start(profile.native)}><MicIcon size={20} /></button>
              )}
            </div>
            {promptDictation.error && <p className="prompt-error">{promptDictation.error}</p>}
            <label className="prompt-name">
              <span>{t("mode.customName")}</span>
              <input value={customName} onChange={(event) => setCustomName(event.target.value)} maxLength={maxPromptNameLength} placeholder={t("mode.customNamePlaceholder")} onKeyDown={(event) => event.key === "Enter" && saveCustomPrompt()} />
            </label>
            <div className="sheet-actions">
              <button className="outline-button sheet-use" type="button" onClick={applyCustomPrompt} disabled={!customDraft.trim()}>{t("mode.customUseOnce")}</button>
              <button className="primary-button sheet-use" type="button" onClick={saveCustomPrompt} disabled={!customDraft.trim() || !customName.trim()}>{t("mode.customSave")}</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

// Typed text is translated in the Conversate mode, so there is no separate text mode.
type InputMode = "photo" | "talk";
const inputModes: { mode: InputMode; label: "input.photo" | "input.talk"; icon: React.ReactNode }[] = [
  { mode: "photo", label: "input.photo", icon: <CameraIcon size={20} /> },
  { mode: "talk", label: "input.talk", icon: <ConversationIcon size={20} /> }
];

// Photo / Conversate switch: a glass pill with a green thumb that slides to the chosen mode.
// Tap an option, or drag the thumb left or right; on release it snaps to the nearer option.
function InputModeSwitch({ inputMode, setInputMode }: { inputMode: InputMode; setInputMode: (value: InputMode) => void }) {
  const { t } = useI18n();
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
      aria-label={t("input.type")}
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
        <button key={item.mode} className={`input-mode-button ${item.mode === inputMode ? "active" : ""}`} type="button" role="tab" aria-selected={item.mode === inputMode} aria-label={t(item.label)} title={t(item.label)} onClick={() => setInputMode(item.mode)}>
          {item.icon}
        </button>
      ))}
    </div>
  );
}

type CameraStatus = "starting" | "live" | "unavailable";

// The browser's still-photo capture (Chrome on Android), which TypeScript does not ship types for.
type ImageCaptureLike = { takePhoto: () => Promise<Blob> };
type ImageCaptureConstructor = new (track: MediaStreamTrack) => ImageCaptureLike;
function getImageCapture() {
  return (window as unknown as { ImageCapture?: ImageCaptureConstructor }).ImageCapture;
}

// The camera stream. Without a size the browser gives only 640×480, too little for small menu
// text, so a 4K stream is asked for; `ideal` never fails, the browser picks the closest it has.
const cameraConstraints: MediaStreamConstraints = {
  video: { facingMode: { ideal: "environment" }, width: { ideal: 3840 }, height: { ideal: 2160 } },
  audio: false
};
// A still photo that takes longer than this is given up for a frame of the stream.
const stillTimeout = 4000;

// Live back-camera stream for the viewfinder. Runs only while `active` is true and always
// stops the camera when it is no longer needed (mode switch, photo taken, screen left).
// capture() takes a photo: where the browser offers it, a real still photo from the camera
// (full resolution, with its own focus, exposure and noise reduction); elsewhere (iPhone),
// or when that fails, the current frame of the stream.
function useCamera(active: boolean) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const trackRef = useRef<MediaStreamTrack | null>(null);
  const [status, setStatus] = useState<CameraStatus>("starting");

  async function capture(): Promise<string | null> {
    const video = videoRef.current;
    if (!video?.videoWidth) return null;
    const frame = () => toResizedJpeg(video, video.videoWidth, video.videoHeight);
    const track = trackRef.current;
    const ImageCapture = getImageCapture();
    if (!track || track.readyState !== "live" || !ImageCapture) return frame();
    try {
      const blob = await Promise.race([
        new ImageCapture(track).takePhoto(),
        new Promise<never>((_, reject) => window.setTimeout(() => reject(new Error("Still photo timed out")), stillTimeout))
      ]);
      // The viewfinder's shape tells which way up the photo is meant to be.
      return await photoFromBlob(blob, video.videoHeight > video.videoWidth);
    } catch (reason: unknown) {
      console.warn("Still photo not available, using a frame of the camera stream:", reason);
      return frame();
    }
  }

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
    navigator.mediaDevices.getUserMedia(cameraConstraints)
      .then((result) => {
        // The user may have left the camera before it finished starting.
        if (cancelled) {
          result.getTracks().forEach((track) => track.stop());
          return;
        }
        stream = result;
        trackRef.current = result.getVideoTracks()[0] ?? null;
        if (videoRef.current) videoRef.current.srcObject = result;
        setStatus("live");
      })
      .catch((reason: unknown) => {
        console.warn("Camera not available:", reason);
        if (!cancelled) setStatus("unavailable");
      });
    return () => {
      cancelled = true;
      trackRef.current = null;
      stream?.getTracks().forEach((track) => track.stop());
    };
  }, [active]);

  return { videoRef, status, capture };
}

// Camera-first Translate home. In photo mode the camera view fills the whole screen and the
// top bar and controls float over it; every shot adds a photo to the tray above the controls,
// and the tray's send button translates all of them together. The bottom bar is the app
// navigation, but its middle button is the shutter (photo) or the learner's microphone
// (conversate), with the gallery next to the shutter.
export function TranslateHome({ scenario, setScenario, customPrompt, setCustomPrompt, languagePair, setLanguagePair, loading, onCreate, error, profile, onOpenProfile, onOpenSaved, onOpenLearn, newLessons, onSaveDialogue, onOpenEncounter, onSavePrompts }: { scenario: Scenario; setScenario: (value: Scenario) => void; customPrompt: string; setCustomPrompt: (value: string) => void; languagePair: LanguagePair; setLanguagePair: (value: LanguagePair | null) => void; loading: boolean; onCreate: (photos?: string[]) => void; error: string; profile: Profile; onOpenProfile: () => void; onOpenSaved: () => void; onOpenLearn: () => void; newLessons?: boolean; onSaveDialogue: (encounter: Encounter) => void; onOpenEncounter: (id: string) => void; onSavePrompts: (prompts: SavedPrompt[]) => void }) {
  const { t, languageName } = useI18n();
  const [inputMode, setInputMode] = useState<InputMode>("photo");
  const [photos, setPhotos] = useState<string[]>([]);
  const [photoError, setPhotoError] = useState("");
  const [flash, setFlash] = useState(0); // replays the shutter flash on every shot
  const [capturing, setCapturing] = useState(false); // a still photo is being taken
  const [viewing, setViewing] = useState<number | null>(null); // photo of the tray shown full size
  const galleryInputRef = useRef<HTMLInputElement>(null);
  const cameraAppInputRef = useRef<HTMLInputElement>(null);
  const camera = useCamera(inputMode === "photo" && !loading);
  const talk = useTalk(profile, languagePair, onSaveDialogue);
  const shownError = photoError || (inputMode === "talk" ? talk.error : "") || error;
  const full = photos.length >= maxImages;

  function addPhotos(added: string[]) {
    setPhotos((current) => [...current, ...added].slice(0, maxImages));
    setPhotoError(photos.length + added.length > maxImages ? t("camera.tooMany", { max: maxImages }) : "");
  }
  async function takePhoto() {
    const video = camera.videoRef.current;
    if (full) {
      setPhotoError(t("camera.tooMany", { max: maxImages }));
    } else if (camera.status === "live" && video?.videoWidth) {
      // The flash shows at once; a still photo can take a moment, so the shutter waits for it.
      setFlash((count) => count + 1);
      setViewing(null);
      setCapturing(true);
      try {
        const photo = await camera.capture();
        if (photo) addPhotos([photo]);
      } finally {
        setCapturing(false);
      }
    } else {
      // Fallback when the live camera is not available: open the phone's own camera app.
      cameraAppInputRef.current?.click();
    }
  }
  async function handlePhotoFiles(event: React.ChangeEvent<HTMLInputElement>) {
    const files = Array.from(event.target.files ?? []);
    event.target.value = ""; // lets the user pick the same file again
    if (files.length === 0) return;
    try {
      addPhotos(await Promise.all(files.slice(0, maxImages - photos.length).map(readPhotoFile)));
      if (files.length > maxImages - photos.length) setPhotoError(t("camera.tooMany", { max: maxImages }));
    } catch (reason: unknown) {
      setPhotoError(reason instanceof Error ? reason.message : t("errors.photoOpen"));
    }
  }
  function removePhoto(index: number) {
    setPhotos((current) => current.filter((_, position) => position !== index));
    setViewing(null);
    setPhotoError("");
  }

  // What the middle button of the bar does right now. The gallery is the last slot of the photo
  // tray, and both sides of a conversation have their own microphone in the chat.
  const talkListening = inputMode === "talk" && Boolean(talk.listeningSpeaker);
  let center: { kind: "shutter" | "busy" | "stop" | "talk"; label: string; icon: React.ReactNode; onClick: () => void; disabled?: boolean };
  if (inputMode === "photo") {
    center = { kind: loading || capturing ? "busy" : "shutter", label: t("camera.take"), icon: null, onClick: () => void takePhoto(), disabled: loading || full || capturing };
  } else if (talkListening) {
    center = { kind: "stop", label: t("talk.doneSpeaking"), icon: <span className="stop-square" />, onClick: talk.stop };
  } else {
    center = { kind: talk.busy ? "busy" : "talk", label: t("talk.speak", { language: languageName(talk.mine) }), icon: <MicIcon size={28} />, onClick: talk.startMine, disabled: talk.busy };
  }

  return (
    <section className={`camera-home ${inputMode === "photo" ? "camera-mode" : ""}`}>
      {/* First in the HTML so the camera view is painted behind the top bar and controls;
          in text mode the CSS "order" property places it between them. */}
      <div className="capture-area">
        {inputMode === "photo" && (
          <div className="camera-view">
            <video ref={camera.videoRef} className="camera-video" autoPlay playsInline muted />
            {camera.status === "unavailable" && !loading && <p className="camera-message">{t("camera.unavailable")}</p>}
            {/* A photo is shown whole, on black where its shape differs from the screen's. */}
            {viewing !== null && photos[viewing] && !loading && (
              <div className="photo-viewer">
                <img className="photo-preview" src={photos[viewing]} alt={t("photo.label", { n: viewing + 1 })} />
                <button className="photo-viewer-close" type="button" aria-label={t("camera.back")} onClick={() => setViewing(null)}><CloseIcon size={20} /></button>
              </div>
            )}
            {loading && photos[0] && <img className="photo-preview" src={photos[photos.length - 1]} alt="" />}
            {loading && <p className="photo-reading">{t("camera.reading", { count: photos.length })}</p>}
            {flash > 0 && <span key={flash} className="shutter-flash" aria-hidden="true" />}
          </div>
        )}
        {inputMode === "talk" && <TalkView talk={talk} onOpen={() => onOpenEncounter(talk.encounterId)} />}
      </div>

      <TranslateTopBar scenario={scenario} setScenario={setScenario} customPrompt={customPrompt} setCustomPrompt={setCustomPrompt} languagePair={languagePair} setLanguagePair={setLanguagePair} profile={profile} onOpenProfile={onOpenProfile} onSavePrompts={onSavePrompts} />
      {shownError && <div className="error-banner">{shownError}</div>}

      {/* Hidden file pickers, opened by the gallery button and by the shutter fallback. */}
      <input ref={galleryInputRef} type="file" accept="image/*" multiple hidden onChange={handlePhotoFiles} />
      <input ref={cameraAppInputRef} type="file" accept="image/*" capture="environment" hidden onChange={handlePhotoFiles} />

      <div className="camera-controls">
        {/* Shown from the start: the gallery button (green; grey and off once the tray is full), and
            next to it the photo tray, one slot per photo (up to maxImages), the photos taken so far
            in the first ones, each removable. Its button translates them all; with no photo it is off. */}
        {inputMode === "photo" && (
          <div className="photo-bar">
          <button className="gallery-button" type="button" aria-label={t("camera.gallery")} title={full ? t("camera.tooMany", { max: maxImages }) : t("camera.gallery")} onClick={() => galleryInputRef.current?.click()} disabled={loading || full}>
            <GalleryIcon size={22} />
          </button>
          <div className="photo-tray">
            <div className="photo-tray-list">
              {Array.from({ length: maxImages }, (_, index) => {
                const photo = photos[index];
                if (!photo) return <span key={`empty-${index}`} className="photo-slot" aria-hidden="true">{index + 1}</span>;
                return (
                  <span className="photo-thumb" key={`${index}-${photo.length}`}>
                    <button className={`photo-thumb-open ${viewing === index ? "viewing" : ""}`} type="button" aria-label={t("photo.show", { n: index + 1 })} onClick={() => setViewing((current) => (current === index ? null : index))}><img src={photo} alt="" /></button>
                    <b>{index + 1}</b>
                    <button className="photo-thumb-remove" type="button" aria-label={t("photo.remove", { n: index + 1 })} onClick={() => removePhoto(index)} disabled={loading}><CloseIcon size={12} /></button>
                  </span>
                );
              })}
            </div>
            <button className={`photo-tray-send ${loading ? "busy" : ""}`} type="button" onClick={() => onCreate(photos)} disabled={loading || photos.length === 0}>
              {loading ? t("camera.readingShort") : <>{t("tray.translate")}{photos.length > 1 ? ` ${photos.length}` : ""} <ArrowIcon size={18} /></>}
            </button>
          </div>
          </div>
        )}
        {talkListening ? (
          <div className="listening-pill" role="status" aria-label={t("common.listening")}>
            <span className="voice-bars" aria-hidden="true"><span /><span /><span /><span /><span /></span>
            <span className="listening-language"><span className="active">{talk.listeningSpeaker === "me" ? t("talk.you", { language: shortLanguageName(talk.mine, t) }) : t("talk.them", { language: shortLanguageName(talk.theirs, t) })}</span></span>
          </div>
        ) : (
          <InputModeSwitch inputMode={inputMode} setInputMode={setInputMode} />
        )}

        {/* This screen's own copy of the bottom navigation (the app's one is hidden here): the middle
            button is the shutter or the microphone, with the gallery next to the shutter.
            The keys re-create the buttons when their job changes, so their animation replays. */}
        <nav className="bottom-nav camera-nav" aria-label={t("nav.main")}>
          <button className="nav-button nav-saved" type="button" onClick={onOpenSaved}><span><BookmarkIcon size={26} /></span>{t("nav.saved")}</button>
          <button className={`nav-center active ${center.kind}`} key={center.kind} type="button" aria-label={center.label} onClick={center.onClick} disabled={center.disabled}>
            <span className="nav-center-circle">{center.icon}</span>
            <span className="nav-center-label" aria-hidden="true">{inputMode === "talk" ? t("nav.talk") : t("nav.translate")}</span>
          </button>
          <button className="nav-button nav-learn" type="button" onClick={onOpenLearn}><span><LearnIcon size={26} />{newLessons && <i className="nav-dot" role="img" aria-label={t("lessons.newBadge")} />}</span>{t("nav.learn")}</button>
        </nav>
      </div>
    </section>
  );
}
