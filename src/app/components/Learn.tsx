// Learn screen: the deck of lessons the AI prepared for the learner, the intro of a lesson with
// its words, the lesson's warm-up, and "My words" with the Anki-style cards (a daily practice bar, the two review
// buttons, and the lists of cards marked "Got it" or "Again").

import { useEffect, useRef, useState, type CSSProperties, type MouseEvent, type PointerEvent } from "react";
import { dismissReasons, gapMark, maxCustomPromptLength, miniGames, plainLessonTitle, type CardStatus, type DismissReason, type Exercise, type Lesson, type LessonSource, type LessonWord, type MiniGame, type Phrase, type PracticeSettings } from "../contract";
import { formatDate } from "../format";
import type { MessageKey } from "../i18n";
import { canSpeak, speak, speechCode } from "../speech";
import { BackIcon, CloseIcon, SettingsIcon, SpeakerIcon, TrashIcon } from "./Icons";
import { useI18n } from "../preferences";

const sourceLabels = { new: "lessons.sourceNew", review: "lessons.sourceReview", stay: "lessons.sourceStay" } as const satisfies Record<LessonSource, MessageKey>;
const reasonLabels = { known: "lessons.reasonKnown", notNow: "lessons.reasonNotNow", notInterested: "lessons.reasonNotInterested" } as const satisfies Record<DismissReason, MessageKey>;

/** Everything "My words" needs: the cards, their marks and today's practice. */
export type WordsProps = {
  cards: Phrase[];
  status: Record<string, CardStatus>;
  markedAt: Record<string, number>;
  goal: number;
  reviewed: number;
  encounterCount: number;
  loading: boolean;
  error: string;
  onGenerate: () => void;
  onMark: (id: string, status: CardStatus) => void;
  onMove: (id: string, status: CardStatus) => void;
  onDelete: (id: string) => void;
};

/** The warm-up of a lesson: on its way from the AI, ready, or failed. */
export type WarmupState = { status: "loading" } | { status: "ready"; exercises: Exercise[] } | { status: "error"; error: string };

type View = { kind: "deck" } | { kind: "lesson"; id: string } | { kind: "warmup"; id: string } | { kind: "words" };

export function Learn({ lessons, lessonsLoading, lessonsError, learningLanguage, onRequestLesson, onDismissLesson, onRestoreLesson, onDismissReason, warmups, onPrepareWarmup, practice, onPracticeChange, words }: {
  lessons: Lesson[];
  lessonsLoading: boolean;
  lessonsError: string;
  learningLanguage: string;
  onRequestLesson: (wish: string) => void;
  /** Removes the lesson and returns the time it was removed, which identifies it for undo and the reason. */
  onDismissLesson: (lesson: Lesson) => number;
  onRestoreLesson: (lesson: Lesson, index: number, at: number) => void;
  onDismissReason: (at: number, reason: DismissReason) => void;
  warmups: Record<string, WarmupState>;
  /** Asks for the warm-up of a lesson unless it is ready or on its way; `again` retries after an error. */
  onPrepareWarmup: (lesson: Lesson, again?: boolean) => void;
  practice: PracticeSettings;
  onPracticeChange: (practice: PracticeSettings) => void;
  words: WordsProps;
}) {
  const { t } = useI18n();
  const [view, setView] = useState<View>({ kind: "deck" });
  const [deckIndex, setDeckIndex] = useState(0); // the lesson on top of the deck
  // The lesson just removed, until its bar (undo and an optional reason) goes away. Kept here, not
  // in the deck, so the bar stays when the last lesson is removed and the deck is gone.
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [removed, setRemoved] = useState<{ lesson: Lesson; index: number; at: number; reason?: DismissReason } | null>(null);
  const removedTimer = useRef<number>();
  useEffect(() => () => window.clearTimeout(removedTimer.current), []);
  const openedId = view.kind === "lesson" || view.kind === "warmup" ? view.id : "";
  const opened = openedId ? lessons.find((lesson) => lesson.id === openedId) : undefined;
  const back = () => setView({ kind: "deck" });

  // The warm-up is prepared as soon as a lesson opens, while the learner looks at its words.
  useEffect(() => {
    if (opened) onPrepareWarmup(opened);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [openedId]);

  function showRemoved(value: typeof removed, duration: number) {
    window.clearTimeout(removedTimer.current);
    setRemoved(value);
    removedTimer.current = window.setTimeout(() => setRemoved(null), duration);
  }
  function dismiss(lesson: Lesson, index: number) {
    showRemoved({ lesson, index, at: onDismissLesson(lesson) }, 7000);
  }
  function undo() {
    if (!removed) return;
    onRestoreLesson(removed.lesson, removed.index, removed.at);
    setDeckIndex(removed.index);
    window.clearTimeout(removedTimer.current);
    setRemoved(null);
  }
  function giveReason(reason: DismissReason) {
    if (!removed) return;
    onDismissReason(removed.at, reason);
    showRemoved({ ...removed, reason }, 1800);
  }

  if (view.kind === "words") {
    return (
      <section className="learn-screen">
        <BackBar label={t("lessons.back")} onBack={back} />
        <p className="eyebrow learn-label">{t("lessons.myWords")}</p>
        <MyWords {...words} />
      </section>
    );
  }
  if (opened && view.kind === "warmup") {
    return (
      <Warmup
        key={opened.id}
        state={warmups[opened.id] ?? { status: "loading" }}
        language={learningLanguage}
        onRetry={() => onPrepareWarmup(opened, true)}
        onExit={() => setView({ kind: "lesson", id: opened.id })}
        // The simulation comes next; until it exists, the end of the warm-up goes back to the lessons.
        onDone={back}
      />
    );
  }
  if (opened) return <LessonIntro lesson={opened} language={learningLanguage} onBack={back} onContinue={() => setView({ kind: "warmup", id: opened.id })} />;

  const gotIt = words.cards.filter((card) => words.status[card.id] === "got-it").length;
  const again = words.cards.filter((card) => words.status[card.id] === "again").length;
  return (
    <section className="learn-screen learn-home">
      {lessons.length > 0
        ? <LessonDeck lessons={lessons} language={learningLanguage} index={deckIndex} setIndex={setDeckIndex} onStart={(id) => setView({ kind: "lesson", id })} onDismiss={dismiss} onOpenSettings={() => setSettingsOpen(true)} />
        : <EmptyDeck loading={lessonsLoading} error={lessonsError} onRequest={onRequestLesson} onOpenSettings={() => setSettingsOpen(true)} />}
      {settingsOpen && <LearnSettings practice={practice} onChange={onPracticeChange} onClose={() => setSettingsOpen(false)} />}

      <button className="my-words-link" type="button" onClick={() => setView({ kind: "words" })}>
        <span className="eyebrow learn-label">{t("lessons.myWords")}</span>
        <span className="my-words-counts">
          <span>✓ {gotIt}</span>
          <span>↻ {again}</span>
          <b aria-hidden="true">›</b>
        </span>
      </button>

      {removed && (
        <div className="dismiss-bar" role="status">
          <div className="dismiss-bar-row">
            <span>{t("lessons.removed")}</span>
            <button className="toast-action" type="button" onClick={undo}>{t("common.undo")}</button>
          </div>
          {removed.reason ? (
            <small>{t("lessons.thanks")}</small>
          ) : (
            <div className="dismiss-reasons">
              <small>{t("lessons.whyRemoved")}</small>
              {dismissReasons.map((reason) => (
                <button key={reason} className="reason-chip" type="button" onClick={() => giveReason(reason)}>{t(reasonLabels[reason])}</button>
              ))}
            </div>
          )}
        </div>
      )}
    </section>
  );
}

function BackBar({ label, onBack }: { label: string; onBack: () => void }) {
  return (
    <div className="result-toolbar">
      <button className="back-icon-button" type="button" aria-label={label} onClick={onBack}><BackIcon /></button>
    </div>
  );
}

// The title with its key words, wrapped in *asterisks* by the AI, set in green italics.
function LessonTitle({ title }: { title: string }) {
  return <>{title.split("*").map((part, index) => (index % 2 === 1 ? <em key={index}>{part}</em> : part))}</>;
}

// ---------------------------------------------------------------- the deck

// Whether the learner has ever flipped through the deck; until then the top card nudges aside
// and a hint says that more lessons wait below it.
const swipedKey = "lc-deck-swiped";
function hasSwiped() {
  try {
    return localStorage.getItem(swipedKey) === "1";
  } catch {
    return false;
  }
}
function rememberSwipe() {
  try {
    localStorage.setItem(swipedKey, "1");
  } catch {
    // the hint shows again next time
  }
}

// The lessons stacked on top of each other, the ones below peeking out up and to the right.
// Swiping the top card either way (or tapping the counter) slides it out and back under the
// deck, so the learner flips through the lessons in a loop; a tap on a peeking card brings it to
// the top. Only ✕ removes a lesson.
//
// The swipe follows the finger like a real card: the card below already moves up while the top
// one is dragged, a quick flick is enough to flip, the card leaves as fast as it was thrown, and
// the cards settle with a little spring (see .deck-card in globals.css).
function LessonDeck({ lessons, language, index, setIndex, onStart, onDismiss, onOpenSettings }: {
  lessons: Lesson[];
  /** The language being learned, for the words' lang attribute. */
  language: string;
  index: number;
  setIndex: (index: number) => void;
  onStart: (id: string) => void;
  onDismiss: (lesson: Lesson, index: number) => void;
  onOpenSettings: () => void;
}) {
  const { t } = useI18n();
  const [drag, setDrag] = useState(0);
  const [dragging, setDragging] = useState(false);
  // The top card sliding out: which way, and how long it takes (from the speed of the swipe).
  const [leaving, setLeaving] = useState<{ id: string; direction: number; duration: number } | null>(null);
  const [showHint, setShowHint] = useState(() => !hasSwiped());
  const gesture = useRef<{ x: number; y: number; offset: number; width: number; samples: { time: number; x: number }[] } | null>(null);
  const dragged = useRef(false);
  const leaveTimer = useRef<number>();
  useEffect(() => () => window.clearTimeout(leaveTimer.current), []);

  const count = lessons.length;
  const several = count > 1;
  // A removed lesson or a new arrival changes the deck: stay within it.
  const position = Math.max(0, Math.min(index, count - 1));
  useEffect(() => {
    if (index !== position) setIndex(position);
  }, [index, position, setIndex]);

  // The top card slides out to one side as fast as it was thrown (px per ms), then goes under
  // the deck as the next one comes up.
  function flip(direction: number, speed = 0, from = 0, width = 320) {
    if (!several || leaving) return;
    const remaining = Math.max(0, width * 1.15 - Math.abs(from));
    // The ease-out curve starts about 1.7 times faster than its average speed.
    const duration = Math.round(Math.min(340, Math.max(140, (remaining / Math.max(speed, 1.1)) * 1.7)));
    setLeaving({ id: lessons[position].id, direction, duration });
    if (showHint) {
      setShowHint(false);
      rememberSwipe();
    }
    leaveTimer.current = window.setTimeout(() => {
      setIndex((position + 1) % count);
      setLeaving(null);
    }, duration);
  }

  function onPointerDown(event: PointerEvent<HTMLElement>) {
    gesture.current = { x: event.clientX, y: event.clientY, offset: 0, width: event.currentTarget.offsetWidth, samples: [] };
    dragged.current = false;
  }
  function onPointerMove(event: PointerEvent<HTMLElement>) {
    const current = gesture.current;
    if (!current || !several || leaving) return;
    const dx = event.clientX - current.x;
    const dy = event.clientY - current.y;
    if (!dragged.current) {
      if (Math.abs(dx) < 8) return;
      // Mostly vertical: the page is being scrolled, not the deck.
      if (Math.abs(dy) > Math.abs(dx)) {
        gesture.current = null;
        return;
      }
      dragged.current = true;
      // The card starts moving from where the drag was recognised, without a jump.
      current.offset = dx;
      setDragging(true);
      event.currentTarget.setPointerCapture(event.pointerId);
    }
    const now = performance.now();
    current.samples = [...current.samples.filter((sample) => now - sample.time < 100), { time: now, x: event.clientX }];
    setDrag(dx - current.offset);
  }
  function onPointerUp() {
    const current = gesture.current;
    if (dragged.current && current) {
      // The speed over the last 100 ms, in px per ms; positive to the right.
      const [first] = current.samples;
      const last = current.samples[current.samples.length - 1];
      const velocity = first && last && last.time > first.time ? (last.x - first.x) / (last.time - first.time) : 0;
      const flicked = Math.abs(velocity) > 0.45 && Math.sign(velocity) === Math.sign(drag) && Math.abs(drag) > 12;
      if (flicked || Math.abs(drag) > current.width * 0.35) flip(Math.sign(drag), Math.abs(velocity), drag, current.width);
    }
    gesture.current = null;
    setDragging(false);
    setDrag(0);
  }
  // A swipe that ends on a button must not press it; a tap on a peeking card brings it to the top.
  function onCardClick(event: MouseEvent<HTMLElement>, card: number, top: boolean) {
    if (dragged.current || !top) {
      event.preventDefault();
      event.stopPropagation();
      if (!dragged.current) setIndex(card);
    }
    dragged.current = false;
  }

  // How far the drag has gone, 0 to 1: the cards below move up by as much. While the top card
  // flies out they are already in their new places, so nothing moves back and forth.
  const progress = leaving ? 1 : dragging ? Math.min(1, Math.abs(drag) / ((gesture.current?.width ?? 320) * 0.5)) : 0;

  return (
    <div className="lesson-deck">
      <div className="deck-heading">
        <p className="eyebrow learn-label">{t("lessons.ready")}</p>
        <div className="deck-actions">
          {several && (
            <button className="deck-count" type="button" aria-label={t("lessons.next")} onClick={() => flip(-1)}>
              {position + 1} / {count}<span aria-hidden="true">›</span>
            </button>
          )}
          <SettingsButton onClick={onOpenSettings} />
        </div>
      </div>
      <div className={`deck ${several ? "several" : ""} ${dragging ? "dragging" : ""}`}>
        {lessons.map((lesson, card) => {
          const depth = (card - position + count) % count; // 0 = on top
          const top = depth === 0;
          const out = leaving?.id === lesson.id ? leaving : null;
          const step = top ? 0 : Math.max(0, depth - progress) * 10;
          const transform = out
            ? `translateX(${out.direction * 115}%)`
            : top && drag
              ? `translateX(${drag}px)`
              : `translate(${step}px, ${-step}px)`;
          const focus = top ? 0 : -1;
          const classes = ["lesson-card", "deck-card", top ? "top" : "below", top && dragging ? "lifted" : "", out ? "leaving" : "", top && several && showHint ? "nudge" : ""];
          return (
            <article
              key={lesson.id}
              className={classes.filter(Boolean).join(" ")}
              style={{ transform, zIndex: count - depth, transitionDuration: out ? `${out.duration}ms` : undefined }}
              aria-hidden={!top}
              onPointerDown={top ? onPointerDown : undefined}
              onPointerMove={top ? onPointerMove : undefined}
              onPointerUp={top ? onPointerUp : undefined}
              onPointerCancel={top ? onPointerUp : undefined}
              onClickCapture={(event) => onCardClick(event, card, top)}
            >
              <div className="lesson-card-top">
                <span className="lesson-source">{t(sourceLabels[lesson.source])}</span>
                <button className="lesson-dismiss" type="button" tabIndex={focus} aria-label={t("lessons.dismiss")} onClick={() => onDismiss(lesson, card)}><CloseIcon size={16} /></button>
              </div>
              <div className="lesson-hero">
                <span className="encounter-icon lesson-emoji" aria-hidden="true">{lesson.emoji}</span>
                <h2 className="lesson-title"><LessonTitle title={lesson.title} /></h2>
                <p className="lesson-why">{lesson.why}</p>
              </div>
              {/* A preview of the words, in the language being learned only: the lesson tells what they mean. */}
              <ul className="lesson-words" lang={speechCode(language)}>
                {lesson.words.map((word) => <li key={word.target}>{word.target}</li>)}
              </ul>
              <button className="primary-button" type="button" tabIndex={focus} onClick={() => onStart(lesson.id)}>
                <span>{t("lessons.start", { count: lesson.words.length })}</span>
                <span aria-hidden="true">→</span>
              </button>
            </article>
          );
        })}
      </div>
      {several && showHint && <p className="deck-hint">← {t("lessons.swipeHint")} →</p>}
    </div>
  );
}

// No lesson waiting: the AI is preparing some, or the learner is done for today and may ask for
// one, optionally saying what they want to practise.
function EmptyDeck({ loading, error, onRequest, onOpenSettings }: { loading: boolean; error: string; onRequest: (wish: string) => void; onOpenSettings: () => void }) {
  const { t } = useI18n();
  const [wish, setWish] = useState("");

  if (loading) {
    return (
      <div className="lesson-deck">
        <div className="deck-heading">
          <p className="eyebrow learn-label">{t("lessons.ready")}</p>
          <SettingsButton onClick={onOpenSettings} />
        </div>
        <div className="lesson-card lesson-card-loading" aria-busy="true">
          <span className="skeleton short" />
          <span className="skeleton title" />
          <span className="skeleton" />
          <span className="skeleton" />
          <p>{t("lessons.preparing")}</p>
        </div>
      </div>
    );
  }
  return (
    <div className="deck-empty">
      <div className="deck-heading end"><SettingsButton onClick={onOpenSettings} /></div>
      {error ? (
        <div className="error-banner">{error}</div>
      ) : (
        <div className="deck-done">
          <span className="deck-done-icon" aria-hidden="true">✓</span>
          <p>{t("lessons.done")}</p>
          <small>{t("lessons.doneHint")}</small>
        </div>
      )}
      <p className="eyebrow learn-label">{t("lessons.askTitle")}</p>
      <div className="input-panel wish-panel">
        <textarea rows={2} maxLength={maxCustomPromptLength} value={wish} onChange={(event) => setWish(event.target.value)} placeholder={t("lessons.wishPlaceholder")} aria-label={t("lessons.askTitle")} />
      </div>
      <button className="primary-button" type="button" onClick={() => onRequest(wish)}>
        <span>{t("lessons.suggest")}</span>
        <span aria-hidden="true">→</span>
      </button>
    </div>
  );
}

// ---------------------------------------------------------------- one lesson: the intro

// Where each word flies in from and how high it sits in the cloud, in turn: the cloud looks
// scattered by hand, yet stays the same every time.
const flyFrom = [[-140, 70], [150, -40], [-90, 120], [130, 90], [-160, -20], [100, 140]];
const cloudLift = [0, 18, -8, 12, -14, 6];

// The romanisation without the respelling in brackets ("zhēnzhū (jen-joo)" → "zhēnzhū"), so a
// word bubble stays small; the word's detail shows all of it.
function shortPronunciation(pronunciation: string) {
  return pronunciation.replace(/\s*\(.*\)\s*$/, "").trim() || pronunciation;
}

// The intro of a lesson: the topic in large type and today's words floating below it. A tap on
// a word opens its detail; the warm-up follows.
function LessonIntro({ lesson, language, onBack, onContinue }: { lesson: Lesson; language: string; onBack: () => void; onContinue: () => void }) {
  const { t } = useI18n();
  const [opened, setOpened] = useState<LessonWord | null>(null);

  function open(word: LessonWord) {
    setOpened(word);
    speak(word.target, language);
  }

  return (
    <section className="learn-screen lesson-intro">
      <BackBar label={t("lessons.back")} onBack={onBack} />
      <div className="intro-hero">
        <span className="encounter-icon intro-emoji" aria-hidden="true">{lesson.emoji}</span>
        <p className="eyebrow learn-label intro-eyebrow">{t("lessons.today")}</p>
        <h1 className="intro-title"><LessonTitle title={lesson.title} /></h1>
      </div>
      <ul className="word-cloud">
        {lesson.words.map((word, order) => {
          const [x, y] = flyFrom[order % flyFrom.length];
          const style = {
            "--order": order,
            "--from-x": `${x}px`,
            "--from-y": `${y}px`,
            "--float": `${2.6 + (order % 3) * 0.45}s`,
            marginTop: `${cloudLift[order % cloudLift.length]}px`
          } as CSSProperties;
          return (
            <li key={word.target} style={style}>
              <button className="word-bubble" type="button" onClick={() => open(word)}>
                <strong lang={speechCode(language)}>{word.target}</strong>
                <span className="bubble-pronunciation">{shortPronunciation(word.pronunciation)}</span>
                <span className="bubble-meaning">{word.meaning}</span>
              </button>
            </li>
          );
        })}
      </ul>
      <p className="intro-hint">{t("lessons.tapWord")}</p>
      <button className="primary-button intro-continue" type="button" onClick={onContinue}>
        <span>{t("lessons.startWarmup")}</span>
        <span aria-hidden="true">→</span>
      </button>
      {opened && <WordSheet word={opened} language={language} onClose={() => setOpened(null)} />}
    </section>
  );
}

// One word up close: pronunciation, meaning, a button that reads it aloud, and its example.
function WordSheet({ word, language, onClose }: { word: LessonWord; language: string; onClose: () => void }) {
  const { t } = useI18n();
  const lang = speechCode(language);
  return (
    <div className="sheet-overlay" onClick={onClose}>
      <div className="bottom-sheet word-sheet" role="dialog" aria-label={word.target} onClick={(event) => event.stopPropagation()}>
        <div className="sheet-header"><span className="sheet-handle" /></div>
        <div className="word-sheet-main">
          <strong lang={lang}>{word.target}</strong>
          {canSpeak() && (
            <button className="word-speak" type="button" aria-label={t("lessons.listen", { word: word.target })} onClick={() => speak(word.target, language)}>
              <SpeakerIcon size={20} />
            </button>
          )}
        </div>
        <span className="word-pronunciation">{word.pronunciation}</span>
        <p className="word-meaning">{word.meaning}</p>
        {word.example && (
          <div className="word-example">
            <span className="eyebrow learn-label">{t("lessons.example")}</span>
            <p lang={lang}>{word.example}</p>
            {word.exampleMeaning && <small>{word.exampleMeaning}</small>}
          </div>
        )}
      </div>
    </div>
  );
}

// ---------------------------------------------------------------- one lesson: the warm-up

const kindLabels = { meaning: "warmup.whatMeans", gap: "warmup.fillGap" } as const satisfies Record<Exercise["kind"], MessageKey>;

// The warm-up: one exercise after another with a progress bar, instant feedback after each
// answer, and a summary at the end. The answers are checked here, not by the AI.
function Warmup({ state, language, onRetry, onExit, onDone }: {
  state: WarmupState;
  language: string;
  onRetry: () => void;
  onExit: () => void;
  onDone: () => void;
}) {
  const { t } = useI18n();
  const [step, setStep] = useState(0);
  const [results, setResults] = useState<boolean[]>([]); // right or wrong, per answered exercise

  const exercises = state.status === "ready" ? state.exercises : [];
  const finished = exercises.length > 0 && step >= exercises.length;

  return (
    <section className="learn-screen warmup">
      <div className="warmup-top">
        <button className="back-icon-button" type="button" aria-label={t("warmup.exit")} onClick={onExit}><CloseIcon size={18} /></button>
        <div className="warmup-progress" role="progressbar" aria-label={t("warmup.progress", { current: Math.min(step + 1, exercises.length), total: exercises.length })} aria-valuemin={0} aria-valuemax={exercises.length} aria-valuenow={results.length}>
          {(exercises.length > 0 ? exercises : Array.from({ length: 8 })).map((_, index) => (
            <span key={index} className={index < results.length ? (results[index] ? "right" : "wrong") : index === step ? "current" : ""} />
          ))}
        </div>
      </div>

      {state.status === "loading" && (
        <div className="warmup-waiting" aria-busy="true">
          <span className="skeleton short" />
          <span className="skeleton title" />
          <span className="skeleton" />
          <span className="skeleton" />
          <p>{t("warmup.preparing")}</p>
        </div>
      )}
      {state.status === "error" && (
        <div className="warmup-waiting">
          <div className="error-banner">{state.error}</div>
          <button className="primary-button" type="button" onClick={onRetry}><span>{t("common.tryAgain")}</span><span aria-hidden="true">↻</span></button>
        </div>
      )}
      {state.status === "ready" && !finished && (
        <ExerciseView
          key={step}
          exercise={exercises[step]}
          language={language}
          onAnswered={(right) => setResults((current) => [...current, right])}
          onNext={() => setStep((current) => current + 1)}
        />
      )}
      {finished && <WarmupSummary exercises={exercises} results={results} onDone={onDone} />}
    </section>
  );
}

// One exercise: the question, four options, and after the answer what was right and why.
function ExerciseView({ exercise, language, onAnswered, onNext }: { exercise: Exercise; language: string; onAnswered: (right: boolean) => void; onNext: () => void }) {
  const { t } = useI18n();
  const [chosen, setChosen] = useState<number | null>(null);
  const lang = speechCode(language);
  const answered = chosen !== null;
  const right = chosen === exercise.answer;
  const rightOption = exercise.options[exercise.answer];
  const [before, after] = exercise.prompt.split(gapMark);
  // The options of a gap exercise are words in the language being learned; of a meaning exercise, meanings.
  const optionLang = exercise.kind === "gap" ? lang : undefined;

  // A new word is heard as soon as it is asked about.
  useEffect(() => {
    if (exercise.kind === "meaning") speak(exercise.word, language);
  }, [exercise, language]);

  function choose(option: number) {
    if (answered) return;
    setChosen(option);
    onAnswered(option === exercise.answer);
    // The completed sentence is read aloud, so the word is heard in its place.
    if (exercise.kind === "gap") speak(`${before}${rightOption}${after}`, language);
  }

  return (
    <div className="exercise">
      <div className="exercise-question">
        <p className="eyebrow learn-label">
          {t(kindLabels[exercise.kind])}
          {!exercise.isNew && <span className="exercise-review"> · ↻ {t("warmup.review")}</span>}
        </p>
        {exercise.kind === "meaning" ? (
          <div className="exercise-word">
            <strong lang={lang}>{exercise.word}</strong>
            <span className="word-pronunciation">{exercise.prompt}</span>
            {canSpeak() && (
              <button className="word-speak" type="button" aria-label={t("lessons.listen", { word: exercise.word })} onClick={() => speak(exercise.word, language)}>
                <SpeakerIcon size={20} />
              </button>
            )}
          </div>
        ) : (
          <div className="exercise-sentence">
            <p lang={lang}>
              {before}
              <span className={`gap-blank ${answered ? (right ? "right" : "wrong") : ""}`}>{answered ? rightOption : "\u00a0"}</span>
              {after}
            </p>
            <small>{exercise.hint}</small>
          </div>
        )}
      </div>

      <div className={`exercise-options ${exercise.kind}`}>
        {exercise.options.map((option, index) => {
          const state = !answered ? "" : index === exercise.answer ? "right" : index === chosen ? "wrong" : "faded";
          return (
            <button key={option} type="button" className={`answer-option ${state}`} lang={optionLang} disabled={answered} onClick={() => choose(index)}>
              {option}
            </button>
          );
        })}
      </div>

      {answered && (
        <div className={`exercise-feedback ${right ? "right" : "wrong"}`} role="status">
          <strong>{right ? `✓ ${t("warmup.correct")}` : `✗ ${t("warmup.wrong", { answer: rightOption })}`}</strong>
          {exercise.explanation && <p>{exercise.explanation}</p>}
          <button className="primary-button" type="button" onClick={onNext} autoFocus>
            <span>{t("warmup.next")}</span>
            <span aria-hidden="true">→</span>
          </button>
        </div>
      )}
    </div>
  );
}

// The end of the warm-up: how it went, and the words worth another look.
function WarmupSummary({ exercises, results, onDone }: { exercises: Exercise[]; results: boolean[]; onDone: () => void }) {
  const { t } = useI18n();
  const correct = results.filter(Boolean).length;
  const missed = Array.from(new Set(exercises.filter((_, index) => results[index] === false).map((exercise) => exercise.word)));
  return (
    <div className="warmup-summary">
      <div className="warmup-summary-main">
        <span className="deck-done-icon" aria-hidden="true">✓</span>
        <h2>{t("warmup.done")}</h2>
        <p>{t("warmup.score", { correct, total: exercises.length })}</p>
        {missed.length === 0 ? (
          <small>{t("warmup.perfect")}</small>
        ) : (
          <div className="warmup-missed">
            <span className="eyebrow learn-label">{t("warmup.toReview")}</span>
            <ul className="lesson-words">
              {missed.map((word) => <li key={word}>{word}</li>)}
            </ul>
          </div>
        )}
      </div>
      <button className="primary-button" type="button" onClick={onDone}>
        <span>{t("warmup.toSimulation")}</span>
        <span aria-hidden="true">→</span>
      </button>
    </div>
  );
}

// ---------------------------------------------------------------- learning settings

const gameInfo = {
  cards: { emoji: "🃏", name: "games.cards", rule: "games.cardsRule" },
  gap: { emoji: "✏️", name: "games.gap", rule: "games.gapRule" },
  match: { emoji: "🔗", name: "games.match", rule: "games.matchRule" },
  speed: { emoji: "⚡", name: "games.speed", rule: "games.speedRule" }
} as const satisfies Record<MiniGame, { emoji: string; name: MessageKey; rule: MessageKey }>;

function SettingsButton({ onClick }: { onClick: () => void }) {
  const { t } = useI18n();
  return <button className="settings-button" type="button" aria-label={t("settings.open")} onClick={onClick}><SettingsIcon size={18} /></button>;
}

// The learning settings, opened with the ⚙ on the Learn screen: which mini-games may appear in a
// warm-up (a tap on a tile turns it on or off; one always stays on), and whether the AI picks
// them for the lesson or they come at random. Every change is saved at once.
function LearnSettings({ practice, onChange, onClose }: { practice: PracticeSettings; onChange: (practice: PracticeSettings) => void; onClose: () => void }) {
  const { t } = useI18n();
  const [refused, setRefused] = useState<MiniGame | null>(null); // the last game on, which cannot be turned off
  const refusedTimer = useRef<number>();
  useEffect(() => () => window.clearTimeout(refusedTimer.current), []);

  function toggle(game: MiniGame) {
    const on = practice.games.includes(game);
    if (on && practice.games.length === 1) {
      window.clearTimeout(refusedTimer.current);
      setRefused(game);
      refusedTimer.current = window.setTimeout(() => setRefused(null), 2200);
      return;
    }
    const games = on ? practice.games.filter((item) => item !== game) : miniGames.filter((item) => item === game || practice.games.includes(item));
    onChange({ ...practice, games });
  }

  return (
    <div className="sheet-overlay" onClick={onClose}>
      <div className="bottom-sheet learn-settings" role="dialog" aria-label={t("settings.title")} onClick={(event) => event.stopPropagation()}>
        <div className="sheet-header">
          <span className="sheet-handle" />
          <h2>{t("settings.title")}</h2>
        </div>

        <div className="settings-section">
          <span className="eyebrow learn-label">{t("settings.games")}</span>
        </div>
        <div className="game-tiles">
          {miniGames.map((game) => {
            const on = practice.games.includes(game);
            const info = gameInfo[game];
            return (
              <button key={game} type="button" className={`game-tile ${on ? "on" : ""} ${refused === game ? "refused" : ""}`} aria-pressed={on} onClick={() => toggle(game)}>
                <span className="game-check" aria-hidden="true">✓</span>
                <span className="game-emoji" aria-hidden="true">{info.emoji}</span>
                <strong>{t(info.name)}</strong>
                <small>{t(info.rule)}</small>
              </button>
            );
          })}
        </div>
        {refused && <p className="settings-note" role="status">{t("settings.keepOne")}</p>}

        <div className="settings-section">
          <span className="eyebrow learn-label">{t("settings.pick")}</span>
        </div>
        <div className="segmented" role="group" aria-label={t("settings.pick")}>
          <button type="button" className={practice.pick === "ai" ? "active" : ""} aria-pressed={practice.pick === "ai"} onClick={() => onChange({ ...practice, pick: "ai" })}>✦ {t("settings.pickAi")}</button>
          <button type="button" className={practice.pick === "random" ? "active" : ""} aria-pressed={practice.pick === "random"} onClick={() => onChange({ ...practice, pick: "random" })}>🎲 {t("settings.pickRandom")}</button>
        </div>
        <small className="settings-explain">{t(practice.pick === "ai" ? "settings.pickAiHint" : "settings.pickRandomHint")}</small>

        <button className="primary-button" type="button" onClick={onClose}>
          <span>{t("settings.done")}</span>
          <span aria-hidden="true">✓</span>
        </button>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------- my words (the Anki-style cards)

// One card face: the target phrase, or (when revealed) its meaning and pronunciation.
function CardFace({ card, revealed }: { card: Phrase; revealed: boolean }) {
  const { t } = useI18n();
  return (
    <>
      <strong>{card.target}</strong>
      {revealed ? (
        <>
          <span className="card-meaning">{card.meaning}</span>
          <span className="pronunciation">{card.pronunciation}</span>
        </>
      ) : (
        <span className="tap-hint">{t("learn.tapToReveal")}</span>
      )}
    </>
  );
}

function MyWords({ cards, status, markedAt, goal, reviewed, encounterCount, loading, error, onGenerate, onMark, onMove, onDelete }: WordsProps) {
  const { t } = useI18n();
  const [revealed, setRevealed] = useState(false);
  const [tab, setTab] = useState<CardStatus>("got-it");
  const [opened, setOpened] = useState<Phrase | null>(null); // card shown in the overlay
  const [openedRevealed, setOpenedRevealed] = useState(false);

  const current = cards.find((card) => !status[card.id]);
  // The lists show the most recently marked cards first.
  const byRecentMark = (a: Phrase, b: Phrase) => (markedAt[b.id] ?? 0) - (markedAt[a.id] ?? 0);
  const gotIt = cards.filter((card) => status[card.id] === "got-it").sort(byRecentMark);
  const again = cards.filter((card) => status[card.id] === "again").sort(byRecentMark);
  const filled = Math.min(reviewed, goal);
  const shown = tab === "got-it" ? gotIt : again;

  function mark(id: string, next: CardStatus) {
    onMark(id, next);
    setRevealed(false);
  }

  // The practice never stops: as soon as every card has a mark, the next batch is requested.
  const askedAgain = useRef(false);
  useEffect(() => {
    if (current) {
      askedAgain.current = false;
      return;
    }
    if (cards.length === 0 || loading || error || askedAgain.current) return;
    askedAgain.current = true;
    onGenerate();
  }, [current, cards.length, loading, error, onGenerate]);

  return (
    <>
      {/* How many cards were practised today, out of the goal from the profile's optional settings. */}
      <div className="daily-goal" aria-label={t("learn.progress", { reviewed, goal })}>
        <div className="daily-goal-bar" aria-hidden="true">
          {Array.from({ length: goal }, (_, index) => (
            <span key={index} className={index < filled ? "filled" : ""} />
          ))}
        </div>
        <small>{t("learn.today", { reviewed, goal })}</small>
      </div>

      {error && <div className="error-banner">{error}</div>}

      {cards.length === 0 ? (
        <div className="learn-empty">
          <p>{t("learn.intro")}</p>
          <button className="primary-button compact" type="button" onClick={onGenerate} disabled={loading || encounterCount === 0}>
            {loading ? t("learn.creating") : t("learn.create")}
          </button>
          {encounterCount === 0 && <small>{t("learn.saveFirst")}</small>}
        </div>
      ) : current ? (
        <>
          {/* Where this word or phrase is useful, taken from the encounter it comes from. */}
          <p className="card-situation">{current.context}</p>
          <button className={`flash-card ${revealed ? "revealed" : ""}`} type="button" onClick={() => setRevealed(!revealed)} aria-label={revealed ? t("learn.hide") : t("learn.show")}>
            <CardFace card={current} revealed={revealed} />
          </button>
          <div className="practice-actions">
            <button className="again-button" type="button" onClick={() => mark(current.id, "again")}>↻<span>{t("learn.again")}</span></button>
            <button className="learned-button" type="button" onClick={() => mark(current.id, "got-it")}>✓<span>{t("learn.gotIt")}</span></button>
          </div>
        </>
      ) : (
        <div className="learn-empty">
          <p>{cards.length === 0 ? t("learn.intro") : error ? t("learn.failed") : t("learn.preparing")}</p>
          {!loading && (cards.length === 0 || error !== "") && (
            <button className="primary-button compact" type="button" onClick={onGenerate} disabled={encounterCount === 0}>
              {cards.length === 0 ? t("learn.create") : t("common.tryAgain")}
            </button>
          )}
          {cards.length === 0 && encounterCount === 0 && <small>{t("learn.saveFirst")}</small>}
        </div>
      )}

      {cards.length > 0 && (
        <div className="review">
          {/* The cards the learner marked, split by the two buttons. */}
          <div className="review-tabs">
            <button className={`review-tab ${tab === "got-it" ? "active" : ""}`} type="button" aria-pressed={tab === "got-it"} onClick={() => setTab("got-it")}>
              ✓ {t("learn.gotIt")} <b>{gotIt.length}</b>
            </button>
            <button className={`review-tab ${tab === "again" ? "active" : ""}`} type="button" aria-pressed={tab === "again"} onClick={() => setTab("again")}>
              ↻ {t("learn.again")} <b>{again.length}</b>
            </button>
          </div>
          <div className="review-list">
            {shown.length === 0 && <p className="review-empty">{t("learn.nothing")}</p>}
            {shown.map((card) => {
              const stamped = markedAt[card.id];
              return (
                <div className="review-row" key={card.id}>
                  <button className="review-open" type="button" onClick={() => { setOpened(card); setOpenedRevealed(false); }}>
                    <strong>{card.target}</strong>
                    <small>{card.meaning}</small>
                  </button>
                  {stamped ? <time className="review-date" dateTime={new Date(stamped).toISOString()}>{formatDate(stamped)}</time> : null}
                  <button className="review-delete" type="button" aria-label={t("common.deleteItem", { name: card.target })} onClick={() => onDelete(card.id)}>
                    <TrashIcon />
                  </button>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* A marked card, revealed full size; it can be moved to the other list or deleted. */}
      {opened && (
        <div className="sheet-overlay" onClick={() => setOpened(null)}>
          <div className="card-sheet" onClick={(event) => event.stopPropagation()}>
            <p className="card-situation">{opened.context}</p>
            <button className={`flash-card ${openedRevealed ? "revealed" : ""}`} type="button" onClick={() => setOpenedRevealed(!openedRevealed)} aria-label={openedRevealed ? t("learn.hide") : t("learn.show")}>
              <CardFace card={opened} revealed={openedRevealed} />
            </button>
            <div className="card-sheet-actions">
              <button className={`again-button ${status[opened.id] === "again" ? "current" : ""}`} type="button" onClick={() => { onMove(opened.id, "again"); setOpened(null); }}>
                ↻<span>{t("learn.again")}</span>
              </button>
              <button className={`learned-button ${status[opened.id] === "got-it" ? "current" : ""}`} type="button" onClick={() => { onMove(opened.id, "got-it"); setOpened(null); }}>
                ✓<span>{t("learn.gotIt")}</span>
              </button>
            </div>
            <button className="card-sheet-delete" type="button" onClick={() => { onDelete(opened.id); setOpened(null); }}>{t("learn.deleteCard")}</button>
          </div>
        </div>
      )}
    </>
  );
}
