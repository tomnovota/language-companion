"use client";

// Conversate mode of the Translate screen (called Talk in the code): a conversation between the
// learner and a local person. It looks like a chat from the start: under the lines so far, each side
// has an empty bubble in its own language where it can speak (microphone) or type its next line;
// the AI translates the line for the other side. The
// learner's lines are read aloud in the local language, and the whole conversation is saved as an
// encounter, so it shows up in Saved and feeds the Learn screen like any translation.

import { useCallback, useEffect, useRef, useState } from "react";
import { requestAI } from "../client";
import { detectLanguage, type DialogueTurn, type Encounter, type InterpretResult, type LanguagePair, type Profile, type Speaker, type TextPiece } from "../contract";
import { languageFlag, languageInfo } from "../places";
import { canSpeak, speakNatural, stopSpeaking, unlockVoice, useSpeechTurn } from "../speech";
import { ArrowIcon, MicIcon, SpeakerIcon } from "./Icons";
import { translateNow, useI18n } from "../preferences";

/** The learner's language and the language of the person they talk to. */
export function talkLanguages(profile: Profile, pair: LanguagePair) {
  const mine = profile.native;
  const candidates = [pair.from, pair.to, profile.learning];
  const theirs = candidates.find((language) => language && language !== detectLanguage && language !== mine) ?? profile.learning;
  return { mine, theirs };
}

// The conversation as a saved encounter: the transcript in the local language as the original,
// in the learner's language as the translation, and the AI's notes as the tips.
function toEncounter(id: string, createdAt: number, title: string, turns: DialogueTurn[], mine: string, theirs: string): Encounter {
  const line = (turn: DialogueTurn, side: "theirs" | "mine") => {
    const inTheirs = turn.speaker === "them" ? turn.said : turn.translation;
    const inMine = turn.speaker === "me" ? turn.said : turn.translation;
    return `- **${turn.speaker === "me" ? "Me" : "Them"}:** ${side === "theirs" ? inTheirs : inMine}`;
  };
  return {
    id,
    createdAt,
    title: title || "Conversation",
    situation: "Spoken conversation",
    helpMode: "Translate only",
    languages: { from: theirs, to: mine },
    pages: [{
      original: turns.map((turn) => line(turn, "theirs")).join("\n"),
      translation: turns.map((turn) => line(turn, "mine")).join("\n"),
      // The result screen shows the lines as a chat: the learner's own line in their language,
      // with what was said in the local language revealed on a tap.
      pieces: turns.map((turn, index): TextPiece => ({
        role: turn.speaker,
        original: turn.speaker === "them" ? turn.said : turn.translation,
        translation: turn.speaker === "me" ? turn.said : turn.translation,
        pronunciation: turn.pronunciation,
        value: "",
        group: index,
        align: turn.speaker === "me" ? "end" : "start"
      }))
    }],
    whatToDo: turns.filter((turn) => turn.note.trim()).slice(-3).map((turn) => `- ${turn.note.trim()}`).join("\n"),
    messages: [],
    dialogue: turns
  };
}

/**
 * State of one conversation. `onSave` gets the conversation as an encounter after every line,
 * so nothing is lost when the learner leaves the screen.
 */
export function useTalk(profile: Profile, pair: LanguagePair, onSave: (encounter: Encounter) => void) {
  const { mine, theirs } = talkLanguages(profile, pair);
  const [turns, setTurns] = useState<DialogueTurn[]>([]);
  const [pending, setPending] = useState<{ speaker: Speaker; said: string } | null>(null); // spoken, being translated
  const [error, setError] = useState("");
  const conversation = useRef({ id: `talk-${Date.now()}`, createdAt: Date.now(), title: "" });
  const turnsRef = useRef<DialogueTurn[]>([]);

  const handleSpoken = useCallback(async (said: string, language: string) => {
    const speaker: Speaker = language === mine ? "me" : "them";
    setPending({ speaker, said });
    setError("");
    try {
      const result = await requestAI<InterpretResult>({
        action: "interpret",
        speaker,
        utterance: said,
        languages: { mine, theirs },
        conversation: turnsRef.current.map(({ speaker: who, said: line, translation }) => ({ speaker: who, said: line, translation })),
        profile
      });
      const turn: DialogueTurn = { speaker, said, translation: result.translation, pronunciation: result.pronunciation, note: result.note };
      const next = [...turnsRef.current, turn];
      turnsRef.current = next;
      setTurns(next);
      conversation.current.title = result.title || conversation.current.title;
      onSave(toEncounter(conversation.current.id, conversation.current.createdAt, conversation.current.title, next, mine, theirs));
      // The learner's line is read aloud for the local person.
      if (speaker === "me") void speakNatural(result.translation, theirs);
    } catch (reason: unknown) {
      setError(reason instanceof Error ? reason.message : translateNow("errors.aiFailed"));
    } finally {
      setPending(null);
    }
  }, [mine, theirs, profile, onSave]);

  const speech = useSpeechTurn(handleSpoken);

  function reset() {
    speech.cancel();
    stopSpeaking();
    turnsRef.current = [];
    setTurns([]);
    setError("");
    conversation.current = { id: `talk-${Date.now()}`, createdAt: Date.now(), title: "" };
  }

  return {
    mine,
    theirs,
    turns,
    pending,
    busy: Boolean(pending),
    listeningSpeaker: speech.listeningLanguage === null ? null : speech.listeningLanguage === mine ? "me" as const : "them" as const,
    transcript: speech.transcript,
    error: error || speech.error,
    startMine: () => { unlockVoice(); speech.start(mine); },
    startTheirs: () => { unlockVoice(); speech.start(theirs); },
    /** A line typed instead of spoken. */
    send: (text: string, speaker: Speaker) => { unlockVoice(); if (text.trim()) void handleSpoken(text.trim(), speaker === "me" ? mine : theirs); },
    stop: speech.stop,
    reset,
    encounterId: conversation.current.id
  };
}

export type TalkState = ReturnType<typeof useTalk>;

// An empty bubble at the bottom of the chat for one side's next line: type it, or tap the
// microphone (labelled with the language's own name, so the local person knows it is theirs).
function TalkComposer({ talk, speaker }: { talk: TalkState; speaker: Speaker }) {
  const { t, languageName } = useI18n();
  const [draft, setDraft] = useState("");
  const language = speaker === "me" ? talk.mine : talk.theirs;
  const listening = talk.listeningSpeaker === speaker;
  const blocked = talk.busy || (talk.listeningSpeaker !== null && !listening);

  function send() {
    if (!draft.trim() || blocked) return;
    talk.send(draft, speaker);
    setDraft("");
  }

  return (
    <div className={`talk-line ${speaker} composer ${listening ? "listening" : ""}`}>
      {listening ? (
        <>
          <span className="talk-compose-live">{talk.transcript || t("common.listening")}</span>
          <div className="talk-compose-row">
            <span className="voice-bars" aria-hidden="true"><span /><span /><span /><span /><span /></span>
            <button className="talk-compose-mic stop" type="button" aria-label={t("talk.doneSpeaking")} onClick={talk.stop}><span className="stop-square" /></button>
          </div>
        </>
      ) : (
        <>
          <textarea
            rows={1}
            value={draft}
            disabled={blocked}
            onChange={(event) => setDraft(event.target.value)}
            onKeyDown={(event) => { if (event.key === "Enter" && !event.shiftKey) { event.preventDefault(); send(); } }}
            placeholder={t("talk.typePlaceholder", { language: languageName(language) })}
            aria-label={t("talk.typePlaceholder", { language: languageName(language) })}
            lang={languageInfo(language)?.code}
          />
          <div className="talk-compose-row">
            <button className="talk-compose-mic" type="button" aria-label={t("talk.speak", { language: languageName(language) })} disabled={blocked} onClick={speaker === "me" ? talk.startMine : talk.startTheirs}>
              <MicIcon size={16} />
              <span lang={languageInfo(language)?.code}>{languageFlag(language)} {languageInfo(language)?.endonym ?? languageName(language)}</span>
            </button>
            {draft.trim() && (
              <button className="talk-compose-send" type="button" aria-label={t("talk.send")} disabled={blocked} onClick={send}><ArrowIcon size={18} /></button>
            )}
          </div>
        </>
      )}
    </div>
  );
}

// The conversation as a chat: the local person's lines on the left, the learner's on the right.
// Each line shows what was said and, larger, its translation for the other side. Under the
// lines, both sides always have an empty bubble for the next line.
export function TalkView({ talk, onOpen }: { talk: TalkState; onOpen: () => void }) {
  const { t, tParts, languageName } = useI18n();
  const [shown, setShown] = useState<DialogueTurn | null>(null); // a line shown full screen to the local person
  const [helpOpen, setHelpOpen] = useState(false); // how the conversation works, shown under the 💡
  const endRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: "smooth", block: "end" });
  }, [talk.turns.length, talk.pending, talk.transcript]);

  return (
    <div className="talk-panel">
      {talk.turns.length > 0 && (
        <div className="talk-actions">
          <button className="text-button" type="button" onClick={talk.reset}>{t("talk.newConversation")}</button>
          <button className="text-button" type="button" onClick={onOpen}>{t("talk.openAsk")}</button>
        </div>
      )}
      {/* Which side speaks which language, and the 💡 that explains how the conversation works. */}
      <div className="talk-intro">
        <div className="talk-sides">
          <span>{languageFlag(talk.theirs)} {languageName(talk.theirs)}</span>
          <button className="talk-help" type="button" aria-label={t("talk.help")} aria-expanded={helpOpen} onClick={() => setHelpOpen((open) => !open)}>💡</button>
          <span>{languageName(talk.mine)} {languageFlag(talk.mine)}</span>
        </div>
        {helpOpen && <small>{tParts("talk.introHint", { mine: languageName(talk.mine), theirs: <strong>{languageName(talk.theirs)}</strong> })}</small>}
      </div>
      {talk.turns.map((turn, index) => (
        <div key={index} className={`talk-line ${turn.speaker}`}>
          <span className="talk-said">{turn.said}</span>
          <strong className="talk-translation">{turn.translation}</strong>
          {turn.pronunciation && <span className="talk-pronunciation">{turn.pronunciation}</span>}
          <span className="talk-line-actions">
            {canSpeak() && (
              <button type="button" aria-label={t("talk.readAloud")} onClick={() => void speakNatural(turn.speaker === "me" ? turn.translation : turn.said, talk.theirs)}>
                <SpeakerIcon size={16} />
              </button>
            )}
            {turn.speaker === "me" && <button type="button" onClick={() => setShown(turn)}>{t("talk.showToThem")}</button>}
          </span>
          {turn.note && <small className="talk-note">💡 {turn.note}</small>}
        </div>
      ))}
      {talk.pending && (
        <div className={`talk-line ${talk.pending.speaker} live`}>
          <span className="talk-said">{talk.pending.said}</span>
          <strong className="talk-translation thinking">{t("talk.translating")}</strong>
        </div>
      )}
      <div className="talk-composer">
        <TalkComposer talk={talk} speaker="them" />
        <TalkComposer talk={talk} speaker="me" />
      </div>
      <div ref={endRef} />
      {shown && (
        // Large text for the local person to read; tap anywhere to close.
        <div className="talk-show" role="dialog" aria-label={t("talk.showToThem")} onClick={() => setShown(null)}>
          <strong>{shown.translation}</strong>
          {shown.pronunciation && <span>{shown.pronunciation}</span>}
          <small>{t("common.tapToClose")}</small>
        </div>
      )}
    </div>
  );
}
