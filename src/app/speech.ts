"use client";

// Speech in and out: dictation into a text field, one spoken turn of the Talk mode, and reading
// a line aloud. All of it uses the browser's Web Speech API, which Chrome on Android supports.

import { useEffect, useRef, useState } from "react";
import type { MessageKey } from "./i18n";
import { translateNow } from "./preferences";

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
const dictationErrorMessages: Record<string, MessageKey> = {
  "not-allowed": "speech.notAllowed",
  "service-not-allowed": "speech.serviceNotAllowed",
  "audio-capture": "speech.audioCapture",
  network: "speech.network",
  "language-not-supported": "speech.languageNotSupported"
};
export function dictationErrorMessage(code: string) {
  const key = dictationErrorMessages[code];
  return key ? translateNow(key) : translateNow("speech.failed", { code });
}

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
      setError(translateNow("speech.unsupported"));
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
      setError(dictationErrorMessage(event.error));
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
      setError(translateNow("speech.unsupported"));
      return;
    }
    recognitionRef.current?.abort();
    stopSpeaking(); // the phone must not hear its own voice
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
      setError(dictationErrorMessage(event.error));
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

// Chrome loads its voices only when they are first asked for, so they are asked for right away.
if (canSpeak()) window.speechSynthesis.getVoices();

// The line being read. It is kept here because Chrome can drop a line nothing refers to any more.
let reading: SpeechSynthesisUtterance | null = null;

/** Reads a line aloud in the given language, interrupting anything still being read. */
export function speak(text: string, language: string, rate = 0.95) {
  if (!canSpeak() || !text.trim()) return;
  const synth = window.speechSynthesis;
  const code = speechCode(language);
  const utterance = new SpeechSynthesisUtterance(text);
  utterance.lang = code;
  // Prefer an installed voice of the same language; the browser picks one otherwise.
  const voices = synth.getVoices();
  const voice = voices.find((item) => item.lang.replace("_", "-") === code) ?? voices.find((item) => item.lang.split(/[-_]/)[0] === code.split("-")[0]);
  if (voice) utterance.voice = voice;
  utterance.rate = rate;
  const done = () => { if (reading === utterance) reading = null; };
  utterance.onend = done;
  utterance.onerror = done;
  reading = utterance;
  if (synth.speaking || synth.pending) {
    // Chrome can swallow a line spoken right after cancel(), so the new line waits a moment.
    synth.cancel();
    window.setTimeout(() => { if (reading === utterance) synth.speak(utterance); }, 80);
  } else {
    synth.resume(); // Chrome sometimes stays paused after the tab was in the background
    synth.speak(utterance);
  }
}

// ---------------------------------------------------------------- natural voice (Conversate)

// The MP3 of each line already read, so a line read again plays at once and costs nothing.
const voiceCache = new Map<string, Promise<string>>();
let voicePlayer: HTMLAudioElement | null = null;
// A moment of silence (a tiny WAV, 0.05 s), played on a tap so the phone allows the voice to play
// later without one.
function silence() {
  const samples = 400;
  const view = new DataView(new ArrayBuffer(44 + samples * 2));
  const write = (offset: number, text: string) => { for (let index = 0; index < text.length; index++) view.setUint8(offset + index, text.charCodeAt(index)); };
  write(0, "RIFF");
  view.setUint32(4, 36 + samples * 2, true);
  write(8, "WAVE");
  write(12, "fmt ");
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true);
  view.setUint16(22, 1, true);
  view.setUint32(24, 8000, true);
  view.setUint32(28, 16000, true);
  view.setUint16(32, 2, true);
  view.setUint16(34, 16, true);
  write(36, "data");
  view.setUint32(40, samples * 2, true);
  return URL.createObjectURL(new Blob([view.buffer], { type: "audio/wav" }));
}

/** Call on a tap (the microphone, send): unlocks audio on phones that play only after a gesture. */
export function unlockVoice() {
  if (typeof window === "undefined") return;
  voicePlayer ??= new Audio();
  if (voicePlayer.src) return;
  voicePlayer.src = silence();
  void voicePlayer.play().catch(() => undefined);
}

/** Stops whatever is being read aloud, the natural voice and the browser's. */
export function stopSpeaking() {
  voicePlayer?.pause();
  if (canSpeak()) window.speechSynthesis.cancel();
}

/**
 * Reads a line aloud with a natural voice (the "speak" action, OpenAI text to speech). When that
 * fails or the phone blocks the playback, the browser's own voice reads it instead.
 */
export async function speakNatural(text: string, language: string) {
  const line = text.trim();
  if (!line) return;
  stopSpeaking();
  const key = `${language}\n${line}`;
  let audio = voiceCache.get(key);
  if (!audio) {
    audio = fetch("/api/companion", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "speak", text: line, language })
    }).then(async (response) => {
      if (!response.ok) throw new Error(`speak ${response.status}`);
      return URL.createObjectURL(await response.blob());
    });
    voiceCache.set(key, audio);
    audio.catch(() => voiceCache.delete(key));
  }
  try {
    const url = await audio;
    voicePlayer ??= new Audio();
    voicePlayer.src = url;
    await voicePlayer.play();
  } catch (reason) {
    console.warn("Natural voice unavailable, using the browser's:", reason);
    speak(line, language);
  }
}

// ---------------------------------------------------------------- recording a spoken try

/** Whether this browser can record the microphone (it needs https or localhost). */
export function canRecord() {
  return typeof window !== "undefined" && typeof MediaRecorder !== "undefined" && Boolean(navigator.mediaDevices?.getUserMedia);
}

// The AI takes WAV or MP3, but browsers record WebM or MP4. So the recording is decoded and written
// again as a small WAV: one channel, 16 000 samples a second, 16 bits (about 32 kB a second).
const wavRate = 16000;
async function recordingToWav(blob: Blob): Promise<string | null> {
  const AudioContextClass = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  const context = new AudioContextClass();
  let decoded: AudioBuffer;
  try {
    decoded = await context.decodeAudioData(await blob.arrayBuffer());
  } finally {
    void context.close();
  }
  const length = Math.ceil(decoded.duration * wavRate);
  if (length < wavRate * 0.3) return null; // shorter than one syllable
  const offline = new OfflineAudioContext(1, length, wavRate);
  const source = offline.createBufferSource();
  source.buffer = decoded;
  source.connect(offline.destination);
  source.start();
  const samples = (await offline.startRendering()).getChannelData(0);
  let peak = 0;
  for (let index = 0; index < samples.length; index++) peak = Math.max(peak, Math.abs(samples[index]));
  // Silence or quiet noise is not sent: the AI could "hear" the line in it.
  if (peak < 0.04) return null;
  const bytes = new Uint8Array(44 + samples.length * 2);
  const view = new DataView(bytes.buffer);
  const write = (offset: number, text: string) => { for (let index = 0; index < text.length; index++) view.setUint8(offset + index, text.charCodeAt(index)); };
  write(0, "RIFF");
  view.setUint32(4, 36 + samples.length * 2, true);
  write(8, "WAVE");
  write(12, "fmt ");
  view.setUint32(16, 16, true); // size of the format part
  view.setUint16(20, 1, true); // plain PCM
  view.setUint16(22, 1, true); // one channel
  view.setUint32(24, wavRate, true);
  view.setUint32(28, wavRate * 2, true); // bytes a second
  view.setUint16(32, 2, true); // bytes a sample
  view.setUint16(34, 16, true); // bits a sample
  write(36, "data");
  view.setUint32(40, samples.length * 2, true);
  for (let index = 0; index < samples.length; index++) view.setInt16(44 + index * 2, Math.max(-1, Math.min(1, samples[index])) * 0x7fff, true);
  // To base64 in pieces, as one huge string of characters would be too much for the browser.
  let binary = "";
  for (let index = 0; index < bytes.length; index += 0x8000) {
    binary += String.fromCharCode.apply(null, Array.prototype.slice.call(bytes.subarray(index, index + 0x8000)) as number[]);
  }
  return btoa(binary);
}

/**
 * Records one spoken try: start(), then stop(), or it stops by itself after maxSeconds. onDone
 * gets the recording as a base64 WAV. Too short or too quiet recordings end with an error instead.
 */
export function useRecorder(onDone: (audio: string) => void, maxSeconds = 8) {
  const recorderRef = useRef<MediaRecorder | null>(null);
  const startingRef = useRef(false);
  const mountedRef = useRef(true);
  const timerRef = useRef<number>();
  const onDoneRef = useRef(onDone);
  const [recording, setRecording] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    onDoneRef.current = onDone;
  }, [onDone]);

  async function start() {
    if (recorderRef.current || startingRef.current) return;
    startingRef.current = true;
    setError("");
    stopSpeaking(); // the recording must not hear the app's own voice
    let stream: MediaStream;
    try {
      stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true } });
    } catch (problem) {
      startingRef.current = false;
      setError(translateNow(problem instanceof DOMException && problem.name === "NotFoundError" ? "speech.audioCapture" : "speech.notAllowed"));
      return;
    }
    startingRef.current = false;
    if (!mountedRef.current) {
      stream.getTracks().forEach((track) => track.stop());
      return;
    }
    const recorder = new MediaRecorder(stream);
    const chunks: Blob[] = [];
    recorder.ondataavailable = (event) => {
      if (event.data.size > 0) chunks.push(event.data);
    };
    recorder.onstop = () => {
      stream.getTracks().forEach((track) => track.stop()); // the microphone is off again
      window.clearTimeout(timerRef.current);
      if (recorderRef.current !== recorder) return; // cancelled: the recording is thrown away
      recorderRef.current = null;
      setRecording(false);
      recordingToWav(new Blob(chunks, { type: recorder.mimeType }))
        .then((audio) => (audio ? onDoneRef.current(audio) : setError(translateNow("speech.heardNothing"))))
        .catch(() => setError(translateNow("speech.recordFailed")));
    };
    recorderRef.current = recorder;
    setRecording(true);
    recorder.start();
    timerRef.current = window.setTimeout(() => {
      if (recorder.state === "recording") recorder.stop();
    }, maxSeconds * 1000);
  }
  /** Ends the recording and hands it over. */
  function stop() {
    if (recorderRef.current?.state === "recording") recorderRef.current.stop();
  }
  /** Ends the recording and throws it away. */
  function cancel() {
    const recorder = recorderRef.current;
    recorderRef.current = null;
    setRecording(false);
    setError("");
    if (recorder?.state === "recording") recorder.stop();
  }

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      const recorder = recorderRef.current;
      recorderRef.current = null;
      if (recorder?.state === "recording") recorder.stop();
    };
  }, []);

  return { recording, error, start, stop, cancel };
}
