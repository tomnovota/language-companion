"use client";

// Speech in and out: dictation into a text field, one spoken turn of the Talk mode, and reading
// a line aloud. All of it uses the browser's Web Speech API, which Chrome on Android supports.

import { useEffect, useRef, useState } from "react";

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
export function getSpeechRecognition() {
  const speechWindow = window as unknown as { SpeechRecognition?: SpeechRecognitionConstructor; webkitSpeechRecognition?: SpeechRecognitionConstructor };
  return speechWindow.SpeechRecognition ?? speechWindow.webkitSpeechRecognition;
}

// Languages of app/places.ts mapped to the language codes the speech recognition understands.
export const speechLanguageCodes: Record<string, string> = {
  Arabic: "ar-SA", Bengali: "bn-BD", Cantonese: "yue-HK", "Chinese (Simplified)": "zh-CN", "Chinese (Traditional)": "zh-TW",
  Czech: "cs-CZ", Danish: "da-DK", Dutch: "nl-NL", English: "en-US", Filipino: "fil-PH", Finnish: "fi-FI", French: "fr-FR",
  German: "de-DE", Greek: "el-GR", Hebrew: "he-IL", Hindi: "hi-IN", Hungarian: "hu-HU", Indonesian: "id-ID", Italian: "it-IT",
  Japanese: "ja-JP", Korean: "ko-KR", Malay: "ms-MY", Norwegian: "nb-NO", Persian: "fa-IR", Polish: "pl-PL", Portuguese: "pt-PT",
  Romanian: "ro-RO", Russian: "ru-RU", Slovak: "sk-SK", Spanish: "es-ES", Swedish: "sv-SE", Thai: "th-TH", Turkish: "tr-TR",
  Ukrainian: "uk-UA", Vietnamese: "vi-VN"
};

// Messages for the speech recognition error codes the user can do something about.
export const dictationErrorMessages: Record<string, string> = {
  "not-allowed": "Microphone access is blocked. Allow it in the browser settings.",
  "service-not-allowed": "Voice input is turned off in this browser. On iPhone, turn on Dictation in Settings > General > Keyboard.",
  "audio-capture": "No microphone was found.",
  network: "Voice input could not reach the speech service. It needs an internet connection and works in Chrome and Safari, not in every browser.",
  "language-not-supported": "Voice input does not support this language in this browser."
};

// Dictation into the text field. The browser does not detect the language by itself, so start()
// gets one of the profile languages. Spoken text is added after the text already in the field.
// Runs only while `active` is true (text mode) and always stops the microphone when it is not.
export function useDictation(active: boolean, input: string, setInput: (value: string) => void) {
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

/** Language code for speech, falling back to English for a language outside the list. */
export function speechCode(language: string) {
  return speechLanguageCodes[language] ?? "en-US";
}

/**
 * One spoken turn of the Talk mode. Recognition stops by itself when the speaker pauses (or when
 * stop() is called), and then hands the whole sentence to onDone. `transcript` shows the words
 * while they are being spoken.
 */
export function useSpeechTurn(onDone: (text: string, language: string) => void) {
  const recognitionRef = useRef<SpeechRecognitionLike | null>(null);
  const onDoneRef = useRef(onDone);
  const [listeningLanguage, setListeningLanguage] = useState<string | null>(null);
  const [transcript, setTranscript] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    onDoneRef.current = onDone;
  }, [onDone]);

  function start(language: string) {
    const Recognition = getSpeechRecognition();
    if (!Recognition) {
      setError("Voice input is not supported in this browser. Try Chrome or Safari.");
      return;
    }
    recognitionRef.current?.abort();
    window.speechSynthesis?.cancel(); // the phone must not hear its own voice
    const recognition = new Recognition();
    recognition.lang = speechCode(language);
    recognition.continuous = false; // a pause ends the turn
    recognition.interimResults = true;
    let spoken = "";
    recognition.onresult = (event) => {
      spoken = "";
      for (let index = 0; index < event.results.length; index++) spoken += event.results[index][0].transcript;
      setTranscript(spoken);
    };
    recognition.onerror = (event) => {
      console.warn("Voice input error:", event.error);
      if (event.error === "no-speech" || event.error === "aborted") return;
      setError(dictationErrorMessages[event.error] ?? `Voice input stopped because of an error (${event.error}). Please try again.`);
    };
    recognition.onend = () => {
      if (recognitionRef.current !== recognition) return; // replaced or cancelled
      recognitionRef.current = null;
      setListeningLanguage(null);
      setTranscript("");
      if (spoken.trim()) onDoneRef.current(spoken.trim(), language);
    };
    recognitionRef.current = recognition;
    setError("");
    setTranscript("");
    setListeningLanguage(language);
    recognition.start();
  }
  /** Ends the turn now; what was said so far is still handed over. */
  function stop() {
    recognitionRef.current?.stop();
  }
  /** Ends the turn and throws away what was said. */
  function cancel() {
    const recognition = recognitionRef.current;
    recognitionRef.current = null;
    setListeningLanguage(null);
    setTranscript("");
    recognition?.abort();
  }

  useEffect(() => () => recognitionRef.current?.abort(), []);

  return { listeningLanguage, transcript, error, setError, start, stop, cancel };
}

/** Whether this browser can read text aloud. */
export function canSpeak() {
  return typeof window !== "undefined" && "speechSynthesis" in window;
}

/** Reads a line aloud in the given language, interrupting anything still being read. */
export function speak(text: string, language: string) {
  if (!canSpeak() || !text.trim()) return;
  const code = speechCode(language);
  const utterance = new SpeechSynthesisUtterance(text);
  utterance.lang = code;
  // Prefer an installed voice of the same language; the browser picks one otherwise.
  const voices = window.speechSynthesis.getVoices();
  const voice = voices.find((item) => item.lang === code) ?? voices.find((item) => item.lang.split("-")[0] === code.split("-")[0]);
  if (voice) utterance.voice = voice;
  utterance.rate = 0.95;
  window.speechSynthesis.cancel();
  window.speechSynthesis.speak(utterance);
}
