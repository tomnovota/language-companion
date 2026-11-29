// Learn screen: the deck of lessons the AI prepared for the learner, the intro of a lesson with
// its phrases, the lesson's warm-up, and "My phrases" with the Anki-style cards (a daily practice bar, the two review
// buttons, and the lists of cards marked "Got it" or "Again").

import { useEffect, useRef, useState, type ComponentType, type CSSProperties, type MouseEvent, type PointerEvent } from "react";
import { dismissReasons, maxCustomPromptLength, maxLessons, miniGames, needsPronunciation, plainLessonTitle, simulationKinds, type CardStatus, type DismissReason, type BuildExercise, type Lesson, type LessonSource, type LessonPhrase, type MiniGame, type Phrase, type DocumentTask, type DocumentText, type PracticeSettings, type PronunciationGrade, type PronunciationRequest, type PronunciationResult, type SimulationDocument, type SimulationKind, type SimulationResult, type SimulationStep, type SpokenLine, type TutorKind, type TutorRequest, type TutorTask } from "../contract";
import { logActivity, quoted } from "../activity";
import { formatDate } from "../format";
import type { MessageKey } from "../i18n";
import { canRecord, canSpeak, speak, speechCode, useRecorder } from "../speech";
import { AnchorIcon, ArrowIcon, BackIcon, BlocksIcon, BoltIcon, BookIcon, BookOpenIcon, BulbIcon, CardsIcon, CharacterGridIcon, ChatIcon, CheckIcon, CloseIcon, CompareIcon, LinkIcon, MicIcon, MicOffIcon, MoreIcon, PlusIcon, QuestionIcon, SettingsIcon, SpeakerIcon, StarIcon, TrashIcon } from "./Icons";
import { Markdown } from "./Markdown";
import { useI18n } from "../preferences";

const sourceLabels = { new: "lessons.sourceNew", review: "lessons.sourceReview", stay: "lessons.sourceStay" } as const satisfies Record<LessonSource, MessageKey>;
const reasonLabels = { known: "lessons.reasonKnown", notNow: "lessons.reasonNotNow", notInterested: "lessons.reasonNotInterested" } as const satisfies Record<DismissReason, MessageKey>;

/** Everything "My phrases" needs: the cards, their marks and today's practice. */
export type PhrasesProps = {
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
export type WarmupState = { status: "loading" } | { status: "ready"; plan: WarmupPlan } | { status: "error"; error: string };

/** The simulation of a lesson: on its way from the AI, ready, or failed. */
/** `kind` is the kind asked for; absent while the AI chooses it. */
export type SimulationState = { status: "loading"; kind?: SimulationKind } | { status: "ready"; simulation: SimulationResult } | { status: "error"; error: string; kind?: SimulationKind };

/** What the helper of the warm-up is asked: everything of a TutorRequest except what the page adds. */
export type AskTutor = (request: Omit<TutorRequest, "action" | "profile">) => Promise<string>;

/** Sends a spoken try to the AI: everything of a PronunciationRequest except what the page adds. */
export type CheckSpeech = (request: Omit<PronunciationRequest, "action" | "profile">) => Promise<PronunciationResult>;

const gradeLabels = { good: "sim.gradeGood", almost: "sim.gradeAlmost", wrong: "sim.gradeWrong" } as const satisfies Record<PronunciationGrade, MessageKey>;
// Why a lesson was removed, as a fact for the activity log.
const dismissReasonFacts: Record<DismissReason, string> = { known: "already knows it", notNow: "not now", notInterested: "not interested" };

/** A phrase of the warm-up: one of the lesson's, or an older one brought back for review. */
export type WarmupPhrase = LessonPhrase & { isNew: boolean };

/** What a warm-up plays: its mini-games in order, its phrases and the build exercises. */
export type WarmupPlan = { games: MiniGame[]; phrases: WarmupPhrase[]; builds: BuildExercise[] };

type View = { kind: "deck" } | { kind: "lesson"; id: string } | { kind: "warmup"; id: string } | { kind: "simulation"; id: string } | { kind: "phrases" };

export function Learn({ lessons, lessonsLoading, lessonsError, learningLanguage, onRequestLesson, onDismissLesson, onRestoreLesson, onDismissReason, warmups, onPrepareWarmup, simulations, onPrepareSimulation, level, practice, onPracticeChange, onFocusMode, onAskTutor, onCheckSpeech, onLessonDone, phrases }: {
  lessons: Lesson[];
  lessonsLoading: boolean;
  lessonsError: string;
  learningLanguage: string;
  onRequestLesson: (wish: string) => void;
  /** Removes the lesson and returns the time it was removed, which identifies it for undo and the reason. */
  onDismissLesson: (lesson: Lesson) => number;
  /** The learner finished a lesson (its conversation or document): the agent looks at how it went. */
  /** A lesson's simulation is finished; `warmup` is how its warm-up went, absent when there was none. */
  onLessonDone: (lesson: Lesson, warmup?: WarmupOutcome) => void;
  onRestoreLesson: (lesson: Lesson, index: number, at: number) => void;
  onDismissReason: (at: number, reason: DismissReason) => void;
  warmups: Record<string, WarmupState>;
  /** Asks for the warm-up of a lesson unless it is ready or on its way; `again` retries after an error. */
  onPrepareWarmup: (lesson: Lesson, again?: boolean) => void;
  simulations: Record<string, SimulationState>;
  /** The learner's level from the profile: beginners see the pronunciation in a document. */
  level: string;
  /** Asks for the simulation of a lesson unless it is ready or on its way; `again` retries after an error. */
  /** `kind`: the kind the learner picked on the lesson's screen; without it the kind is automatic. */
  onPrepareSimulation: (lesson: Lesson, again?: boolean, kind?: SimulationKind) => void;
  practice: PracticeSettings;
  onPracticeChange: (practice: PracticeSettings) => void;
  /** True while the warm-up is open: the app hides its header and bottom bar for it. */
  onFocusMode: (active: boolean) => void;
  /** Asks the helper of the warm-up; resolves to its answer in Markdown. */
  onAskTutor: AskTutor;
  /** Checks how the learner said a line of the conversation. */
  onCheckSpeech: CheckSpeech;
  phrases: PhrasesProps;
}) {
  const { t } = useI18n();
  // Lessons in which the learner turned speaking off (on the lesson screen or in the conversation).
  // Kept for this visit only.
  const [quietLessons, setQuietLessons] = useState<string[]>([]);
  const setSpeaking = (id: string, on: boolean) => setQuietLessons((list) => (on ? list.filter((item) => item !== id) : [...list.filter((item) => item !== id), id]));
  const [view, setView] = useState<View>({ kind: "deck" });
  const [deckIndex, setDeckIndex] = useState(0); // the lesson on top of the deck
  // The lesson just removed, until its bar (undo and an optional reason) goes away. Kept here, not
  // in the deck, so the bar stays when the last lesson is removed and the deck is gone.
  const [settingsOpen, setSettingsOpen] = useState(false);
  // How the warm-up of each lesson went in this visit, handed on when the lesson is finished.
  const warmupOutcomes = useRef<Record<string, WarmupOutcome>>({});
  const [removed, setRemoved] = useState<{ lesson: Lesson; index: number; at: number; reason?: DismissReason } | null>(null);
  const removedTimer = useRef<number>();
  useEffect(() => () => window.clearTimeout(removedTimer.current), []);
  const openedId = view.kind === "lesson" || view.kind === "warmup" || view.kind === "simulation" ? view.id : "";
  const opened = openedId ? lessons.find((lesson) => lesson.id === openedId) : undefined;
  const back = () => setView({ kind: "deck" });

  // An opened lesson (its overview, warm-up and simulation) takes the whole screen; going back to
  // the deck (or leaving the Learn screen) brings the app's bars back.
  const focused = (view.kind === "lesson" || view.kind === "warmup" || view.kind === "simulation") && Boolean(opened);
  useEffect(() => {
    onFocusMode(focused);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [focused]);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => () => onFocusMode(false), []);

  // The warm-up is prepared as soon as a lesson opens, while the learner looks at its phrases, and
  // again when its settings are changed on the lesson's screen (the old one is dropped then).
  const practiceKey = JSON.stringify(practice);
  useEffect(() => {
    if (opened) onPrepareWarmup(opened);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [openedId, practiceKey]);

  // With the warm-up turned off in the settings, START goes straight to the simulation.
  const warmupOff = practice.warmupGames === 0;

  // The simulation is prepared as soon as the lesson opens, next to the warm-up: it takes longer to
  // write, so it is ready when the warm-up ends.
  useEffect(() => {
    if (opened) onPrepareSimulation(opened);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [openedId, view.kind]);

  function showRemoved(value: typeof removed, duration: number) {
    window.clearTimeout(removedTimer.current);
    setRemoved(value);
    removedTimer.current = window.setTimeout(() => setRemoved(null), duration);
  }
  function dismiss(lesson: Lesson, index: number) {
    logActivity("deck", `Lesson ${quoted(plainLessonTitle(lesson.title))} removed from the deck`);
    showRemoved({ lesson, index, at: onDismissLesson(lesson) }, 7000);
  }
  function undo() {
    if (!removed) return;
    logActivity("deck", `Lesson ${quoted(plainLessonTitle(removed.lesson.title))} put back into the deck`);
    onRestoreLesson(removed.lesson, removed.index, removed.at);
    setDeckIndex(removed.index);
    window.clearTimeout(removedTimer.current);
    setRemoved(null);
  }
  function giveReason(reason: DismissReason) {
    if (!removed) return;
    logActivity("deck", `Reason for removing ${quoted(plainLessonTitle(removed.lesson.title))}: ${dismissReasonFacts[reason]}`);
    onDismissReason(removed.at, reason);
    showRemoved({ ...removed, reason }, 1800);
  }

  if (view.kind === "phrases") {
    return (
      <section className="learn-screen">
        <BackBar label={t("lessons.back")} onBack={back} />
        <p className="eyebrow learn-label">{t("lessons.myPhrases")}</p>
        <MyPhrases {...phrases} />
      </section>
    );
  }
  if (opened && view.kind === "warmup") {
    return (
      <Warmup
        key={opened.id}
        state={warmups[opened.id] ?? { status: "loading" }}
        language={learningLanguage}
        lessonTitle={plainLessonTitle(opened.title)}
        onAskTutor={onAskTutor}
        onRetry={() => onPrepareWarmup(opened, true)}
        onExit={() => setView({ kind: "lesson", id: opened.id })}
        onDone={(outcome) => {
          warmupOutcomes.current[opened.id] = outcome;
          setView({ kind: "simulation", id: opened.id });
        }}
      />
    );
  }
  if (opened && view.kind === "simulation") {
    const prepared = simulations[opened.id];
    if (prepared?.status === "ready" && prepared.simulation.kind === "document" && prepared.simulation.document) {
      return (
        <DocumentView
          key={opened.id}
          lesson={opened}
          scene={prepared.simulation.scene}
          document={prepared.simulation.document}
          tasks={prepared.simulation.tasks}
          language={learningLanguage}
          level={level}
          onAskTutor={onAskTutor}
          onExit={() => setView({ kind: "lesson", id: opened.id })}
          onFinished={() => onLessonDone(opened, warmupOutcomes.current[opened.id])}
          onDone={back}
        />
      );
    }
    return (
      <SimulationView
        key={opened.id}
        lesson={opened}
        state={simulations[opened.id] ?? { status: "loading" }}
        language={learningLanguage}
        onRetry={() => onPrepareSimulation(opened, true)}
        onAskTutor={onAskTutor}
        onCheckSpeech={onCheckSpeech}
        speaking={!quietLessons.includes(opened.id)}
        onSpeakingOff={() => setSpeaking(opened.id, false)}
        onExit={() => setView({ kind: "lesson", id: opened.id })}
        onFinished={() => onLessonDone(opened, warmupOutcomes.current[opened.id])}
        // The end of the lesson comes later; until then, the end of the simulation goes back to the lessons.
        onDone={back}
      />
    );
  }
  if (opened) {
    const prepared = simulations[opened.id];
    const simulationKind = prepared?.status === "ready" ? prepared.simulation.kind : prepared?.kind;
    return (
      <>
        <LessonIntro lesson={opened} language={learningLanguage} speaking={!quietLessons.includes(opened.id)} onSpeakingChange={(on) => setSpeaking(opened.id, on)} simulationKind={simulationKind} onSimulationKind={(kind) => onPrepareSimulation(opened, false, kind)} onOpenSettings={() => setSettingsOpen(true)} onBack={back} onContinue={() => setView({ kind: warmupOff ? "simulation" : "warmup", id: opened.id })} />
        {/* The warm-up settings belong to the lesson about to start; changing them prepares its warm-up again. */}
        {settingsOpen && <LearnSettings practice={practice} onChange={onPracticeChange} onClose={() => setSettingsOpen(false)} />}
      </>
    );
  }

  const gotIt = phrases.cards.filter((card) => phrases.status[card.id] === "got-it").length;
  const again = phrases.cards.filter((card) => phrases.status[card.id] === "again").length;
  return (
    <section className="learn-screen learn-home">
      {lessons.length > 0
        ? <LessonDeck lessons={lessons} language={learningLanguage} index={deckIndex} setIndex={setDeckIndex} onStart={(id) => setView({ kind: "lesson", id })} onDismiss={dismiss} wish={{ loading: lessonsLoading, error: lessonsError, onRequest: onRequestLesson }} />
        : <EmptyDeck loading={lessonsLoading} error={lessonsError} onRequest={onRequestLesson} />}

      <button className="my-phrases-card" type="button" onClick={() => setView({ kind: "phrases" })}>
        <span className="icon-tile"><BookIcon size={22} /></span>
        <span className="my-phrases-copy">
          <strong>{t("lessons.myPhrases")}</strong>
          <span className="my-phrases-counts">
            <span className="known">{t("lessons.knownCount", { count: gotIt })}</span>
            <span aria-hidden="true">·</span>
            <span>{t("lessons.againCount", { count: again })}</span>
          </span>
        </span>
        <b aria-hidden="true">›</b>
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
// the top. Only ✕ removes a lesson. The last card is not a lesson but the "+" card, where the
// learner asks for a new lesson of their own (NewLessonCard).
//
// The swipe follows the finger like a real card: the card below already moves up while the top
// one is dragged, a quick flick is enough to flip, the card leaves as fast as it was thrown, and
// the cards settle with a little spring (see .deck-card in globals.css).
function LessonDeck({ lessons, language, index, setIndex, onStart, onDismiss, wish }: {
  lessons: Lesson[];
  /** The language being learned, for the phrases' lang attribute. */
  language: string;
  index: number;
  setIndex: (index: number) => void;
  onStart: (id: string) => void;
  onDismiss: (lesson: Lesson, index: number) => void;
  /** Asking for a lesson of one's own, on the "+" card at the end of the deck. */
  wish: { loading: boolean; error: string; onRequest: (wish: string) => void };
}) {
  const { t } = useI18n();
  const [drag, setDrag] = useState(0);
  const [dragging, setDragging] = useState(false);
  // The top card sliding out: which way, how long it takes (from the speed of the swipe), and the lesson that comes on top.
  const [leaving, setLeaving] = useState<{ id: string; direction: number; duration: number; target: number } | null>(null);
  const [showHint, setShowHint] = useState(() => !hasSwiped());
  const gesture = useRef<{ x: number; y: number; offset: number; width: number; samples: { time: number; x: number }[] } | null>(null);
  const dragged = useRef(false);
  const leaveTimer = useRef<number>();
  useEffect(() => () => window.clearTimeout(leaveTimer.current), []);

  // The lessons, then the "+" card.
  const cards: { id: string; lesson?: Lesson }[] = [...lessons.map((lesson) => ({ id: lesson.id, lesson })), { id: newLessonCardId }];
  const count = cards.length;
  const several = count > 1;
  // A removed lesson or a new arrival changes the deck: stay within it.
  const position = Math.max(0, Math.min(index, count - 1));
  useEffect(() => {
    if (index !== position) setIndex(position);
  }, [index, position, setIndex]);

  // The top card slides out to one side as fast as it was thrown (px per ms), then goes under
  // the deck. Thrown to the left, the next lesson comes up; to the right, the one before.
  function flip(direction: number, speed = 0, from = 0, width = 320) {
    if (!several || leaving) return;
    const remaining = Math.max(0, width * 1.15 - Math.abs(from));
    // The ease-out curve starts about 1.7 times faster than its average speed.
    const duration = Math.round(Math.min(340, Math.max(140, (remaining / Math.max(speed, 1.1)) * 1.7)));
    const target = direction < 0 ? (position + 1) % count : (position - 1 + count) % count;
    setLeaving({ id: cards[position].id, direction, duration, target });
    if (showHint) {
      setShowHint(false);
      rememberSwipe();
    }
    leaveTimer.current = window.setTimeout(() => {
      setIndex(target);
      setLeaving(null);
    }, duration);
  }

  function onPointerDown(event: PointerEvent<HTMLElement>) {
    // Typing in the "+" card's field (or selecting its text) must not move the card.
    if ((event.target as HTMLElement).closest("textarea, input")) return;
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
  // Right under the top card lies the lesson a swipe brings: the next one, or while the top card is
  // dragged (or thrown) to the right, the one before. The dots follow at once.
  const backward = leaving ? leaving.direction > 0 : dragging && drag > 0;
  const shown = leaving?.target ?? position;

  return (
    <div className="lesson-deck">
      <div className="deck-heading">
        <h1 className="deck-title">{t("lessons.heading")}</h1>
      </div>
      <div className={`deck ${several ? "several" : ""} ${dragging ? "dragging" : ""}`}>
        {cards.map(({ id, lesson }, card) => {
          const depth = (backward ? position - card + count : card - position + count) % count; // 0 = on top
          const top = depth === 0;
          const out = leaving?.id === id ? leaving : null;
          const step = top ? 0 : Math.max(0, depth - progress) * 10;
          const transform = out
            ? `translateX(${out.direction * 115}%)`
            : top && drag
              ? `translateX(${drag}px)`
              : `translate(${step}px, ${-step}px)`;
          const focus = top ? 0 : -1;
          const classes = ["lesson-card", "deck-card", lesson ? "" : "new-lesson-card", top ? "top" : "below", top && dragging ? "lifted" : "", out ? "leaving" : "", top && several && showHint ? "nudge" : ""];
          return (
            <article
              key={id}
              className={classes.filter(Boolean).join(" ")}
              style={{ transform, zIndex: count - depth, transitionDuration: out ? `${out.duration}ms` : undefined }}
              aria-hidden={!top}
              onPointerDown={top ? onPointerDown : undefined}
              onPointerMove={top ? onPointerMove : undefined}
              onPointerUp={top ? onPointerUp : undefined}
              onPointerCancel={top ? onPointerUp : undefined}
              onClickCapture={(event) => onCardClick(event, card, top)}
              // The whole top card opens the lesson; a swipe or a tap on a card below does not (onCardClick).
              onClick={top && lesson ? () => onStart(lesson.id) : undefined}
            >
              {/* The lesson asked for comes on top of the deck. */}
              {!lesson ? <NewLessonCard {...wish} full={lessons.length >= maxLessons} active={top} onAdded={() => setIndex(0)} /> : <>
              <div className="lesson-card-top">
                <span className={`lesson-source ${lesson.source}`}>✦ {t(sourceLabels[lesson.source])}</span>
                <button className="lesson-dismiss" type="button" tabIndex={focus} aria-label={t("lessons.dismiss")} onClick={(event) => { event.stopPropagation(); onDismiss(lesson, card); }}><CloseIcon size={16} /></button>
              </div>
              <div className="lesson-hero">
                <span className="encounter-icon lesson-emoji" aria-hidden="true">{lesson.emoji}</span>
                {/* Only the headline: the reason and the phrases are shown when the lesson is opened. */}
                <h2 className="lesson-title"><LessonTitle title={lesson.title} /></h2>
              </div>
              {/* A quiet hint that the card opens; a real button, so the lesson also opens from the keyboard. */}
              <button className="lesson-open" type="button" tabIndex={focus} onClick={(event) => { event.stopPropagation(); onStart(lesson.id); }}>
                {t("lessons.tapToOpen")} <span aria-hidden="true">›</span>
              </button>
              </>}
            </article>
          );
        })}
      </div>
      {/* Under the deck: arrows to the previous and the next lesson, and one numbered dot per
          lesson, the current one filled green. A tap on a number brings that lesson on top. */}
      {several && (
        <div className="deck-nav">
          <button className="deck-arrow" type="button" aria-label={t("lessons.previous")} onClick={() => flip(1)}><BackIcon size={20} /></button>
          <div className="deck-dots">
            {cards.map(({ id, lesson }, dot) => (
              <button key={id} type="button" className={`${dot === shown ? "active" : ""} ${lesson ? "" : "new"}`} aria-label={lesson ? t("lessons.showLesson", { title: plainLessonTitle(lesson.title) }) : t("lessons.newTitle")} aria-current={dot === shown} onClick={() => setIndex(dot)}>{lesson ? dot + 1 : <PlusIcon size={15} />}</button>
            ))}
          </div>
          <button className="deck-arrow next" type="button" aria-label={t("lessons.next")} onClick={() => flip(-1)}><BackIcon size={20} /></button>
        </div>
      )}
      {several && showHint && <p className="deck-hint">{t("lessons.swipeHint")}</p>}
    </div>
  );
}

// The "+" card at the end of the deck: it explains that the app prepares a new lesson from what
// the learner writes here, and takes the wish. While the lesson is prepared the button shows three
// bouncing dots; when it has come, the field is emptied and the new lesson comes on top. With a full
// deck the card only says that there can be at most maxLessons.
const newLessonCardId = "new-lesson";
function NewLessonCard({ loading, error, full, active, onRequest, onAdded }: { loading: boolean; error: string; full: boolean; active: boolean; onRequest: (wish: string) => void; onAdded: () => void }) {
  const { t } = useI18n();
  const [wish, setWish] = useState("");
  const [sent, setSent] = useState(false); // asked, and the answer has not come yet
  const [tried, setTried] = useState(false); // asked from this card, so an error is about this wish

  useEffect(() => {
    if (!sent || loading) return;
    setSent(false);
    if (error) return;
    setWish("");
    setTried(false);
    onAdded();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sent, loading, error]);

  function send() {
    if (!wish.trim() || loading || full) return;
    setSent(true);
    setTried(true);
    onRequest(wish);
  }
  const focus = active ? 0 : -1;

  return (
    <>
      <div className="lesson-card-top">
        <span className="lesson-source new">✦ {t("lessons.newTitle")}</span>
      </div>
      <div className="lesson-hero new-lesson-hero">
        <span className="encounter-icon lesson-emoji new-lesson-plus" aria-hidden="true"><PlusIcon size={34} /></span>
        <h2 className="new-lesson-title">{t("lessons.newHeading")}</h2>
        <p className="new-lesson-explain">{full ? t("lessons.full", { count: maxLessons }) : t("lessons.newExplain")}</p>
      </div>
      {!full && (
        <form className="new-lesson-form" onSubmit={(event) => { event.preventDefault(); send(); }}>
          <textarea rows={2} tabIndex={focus} maxLength={maxCustomPromptLength} value={wish} disabled={loading && sent} onChange={(event) => setWish(event.target.value)} onKeyDown={(event) => { if (event.key === "Enter" && !event.shiftKey) { event.preventDefault(); send(); } }} placeholder={t("lessons.wishPlaceholder")} aria-label={t("lessons.newHeading")} />
          {tried && !loading && error && <small className="wish-error" role="alert">{error}</small>}
          <button className="primary-button new-lesson-send" type="submit" tabIndex={focus} disabled={!wish.trim() || loading} aria-busy={loading && sent}>
            {loading && sent ? <><span>{t("lessons.preparing")}</span><span className="wish-dots" aria-hidden="true"><span /><span /><span /></span></> : <><span>{t("lessons.newCreate")}</span><ArrowIcon size={20} /></>}
          </button>
        </form>
      )}
    </>
  );
}

// No lesson waiting: the AI is preparing some, or the learner is done for today and may ask for
// one, optionally saying what they want to practise.
function EmptyDeck({ loading, error, onRequest }: { loading: boolean; error: string; onRequest: (wish: string) => void }) {
  const { t } = useI18n();
  const [wish, setWish] = useState("");

  if (loading) {
    return (
      <div className="lesson-deck">
        <div className="deck-heading">
          <h1 className="deck-title">{t("lessons.heading")}</h1>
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
      <div className="deck-heading">
        <h1 className="deck-title">{t("lessons.heading")}</h1>
      </div>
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

// Where each phrase flies in from and how high it sits in the cloud, in turn: the cloud looks
// scattered by hand, yet stays the same every time.
const flyFrom = [[-140, 70], [150, -40], [-90, 120], [130, 90], [-160, -20], [100, 140]];
const cloudLift = [0, 18, -8, 12, -14, 6];

// The pronunciation to show: none for a language in Latin letters, which the learner reads as it is.
const readAs = (language: string, pronunciation: string) => (needsPronunciation(language) ? pronunciation : "");

// The romanisation without the respelling in brackets ("zhēnzhū (jen-joo)" → "zhēnzhū"), so a
// phrase bubble stays small; the phrase's detail shows all of it.
function shortPronunciation(pronunciation: string) {
  if (!pronunciation) return "";
  return pronunciation.replace(/\s*\(.*\)\s*$/, "").trim() || pronunciation;
}

// The intro of a lesson: the topic in large type and today's phrases floating below it. A tap on
// a phrase opens its detail. Above START, the kind of simulation: the automatic one is already
// selected, and a tap on the other prepares that one instead. The warm-up follows.
function LessonIntro({ lesson, language, speaking, onSpeakingChange, simulationKind, onSimulationKind, onOpenSettings, onBack, onContinue }: {
  lesson: Lesson;
  language: string;
  /** Whether the lesson asks the learner to say lines aloud. */
  speaking: boolean;
  onSpeakingChange: (on: boolean) => void;
  /** The kind of simulation prepared (or being prepared); absent while the AI chooses it. */
  simulationKind?: SimulationKind;
  onSimulationKind: (kind: SimulationKind) => void;
  /** Opens the warm-up settings. */
  onOpenSettings: () => void;
  onBack: () => void;
  onContinue: () => void;
}) {
  const { t } = useI18n();
  const [opened, setOpened] = useState<LessonPhrase | null>(null);

  function open(phrase: LessonPhrase) {
    setOpened(phrase);
    speak(phrase.target, language);
  }

  return (
    <section className="learn-screen lesson-intro">
      <div className="result-toolbar">
        <button className="back-icon-button" type="button" aria-label={t("lessons.back")} onClick={onBack}><BackIcon size={25} /></button>
        {/* Speaking on or off for this lesson: a pill with the microphone and a short label; crossed out and grey when off. */}
        <button className={`speak-toggle ${speaking ? "" : "off"}`} type="button" aria-pressed={speaking} aria-label={t(speaking ? "lessons.speakingOn" : "lessons.speakingOff")} title={t(speaking ? "lessons.speakingOn" : "lessons.speakingOff")} onClick={() => onSpeakingChange(!speaking)}>
          {speaking ? <MicIcon size={20} /> : <MicOffIcon size={20} />}
          <span>{t("lessons.speaking")}</span>
        </button>
        {/* The warm-up settings (which games, how many), next to Speaking. */}
        <SettingsButton onClick={onOpenSettings} />
      </div>
      <div className="intro-hero">
        <p className="eyebrow learn-label intro-eyebrow">{t("lessons.today")}</p>
        <h1 className="intro-title"><LessonTitle title={lesson.title} /></h1>
      </div>
      <ul className="phrase-cloud">
        {lesson.phrases.map((phrase, order) => {
          const [x, y] = flyFrom[order % flyFrom.length];
          const style = {
            "--order": order,
            "--from-x": `${x}px`,
            "--from-y": `${y}px`,
            "--float": `${2.6 + (order % 3) * 0.45}s`,
            marginTop: `${cloudLift[order % cloudLift.length]}px`
          } as CSSProperties;
          return (
            <li key={phrase.target} style={style}>
              <button className="phrase-bubble" type="button" onClick={() => open(phrase)}>
                <strong lang={speechCode(language)}>{phrase.target}</strong>
                <span className="bubble-pronunciation">{shortPronunciation(readAs(language, phrase.pronunciation))}</span>
                <span className="bubble-meaning">{phrase.meaning}</span>
              </button>
            </li>
          );
        })}
      </ul>
      <div className="intro-actions intro-continue">
        <div className="pick-switch simulation-pick" role="group" aria-label={t("settings.simulation")}>
          {simulationKinds.map((kind) => (
            <button key={kind} type="button" className={simulationKind === kind ? "active" : ""} aria-pressed={simulationKind === kind} onClick={() => onSimulationKind(kind)}>
              {kind === "conversation" ? <ChatIcon size={16} /> : <BookOpenIcon size={16} />}
              {t(kind === "conversation" ? "settings.simConversation" : "settings.simDocument")}
            </button>
          ))}
        </div>
        <button className="primary-button intro-start" type="button" onClick={onContinue}>
          {t("lessons.startShort")}
        </button>
      </div>
      {opened && <PhraseSheet phrase={opened} language={language} onClose={() => setOpened(null)} />}
    </section>
  );
}

// One phrase up close: pronunciation, meaning, a button that reads it aloud, and its example.
function PhraseSheet({ phrase, language, onClose }: { phrase: LessonPhrase; language: string; onClose: () => void }) {
  const { t } = useI18n();
  const lang = speechCode(language);
  return (
    <div className="sheet-overlay" onClick={onClose}>
      <div className="bottom-sheet phrase-sheet" role="dialog" aria-label={phrase.target} onClick={(event) => event.stopPropagation()}>
        <div className="sheet-header"><span className="sheet-handle" /></div>
        <div className="phrase-sheet-main">
          <strong lang={lang}>{phrase.target}</strong>
          {canSpeak() && (
            <button className="phrase-speak" type="button" aria-label={t("lessons.listen", { phrase: phrase.target })} onClick={() => speak(phrase.target, language)}>
              <SpeakerIcon size={20} />
            </button>
          )}
        </div>
        <span className="phrase-pronunciation">{readAs(language, phrase.pronunciation)}</span>
        <p className="phrase-meaning">{phrase.meaning}</p>
        {phrase.example && (
          <div className="phrase-example">
            <span className="eyebrow learn-label">{t("lessons.example")}</span>
            <p lang={lang}>{phrase.example}</p>
            {phrase.exampleMeaning && <small>{phrase.exampleMeaning}</small>}
          </div>
        )}
      </div>
    </div>
  );
}

// ---------------------------------------------------------------- one lesson: the warm-up

/** How one mini-game went: how many phrases were right on the first try, and the ones that were not. */
/** How one mini-game went: the score, the phrases it tested (`practised`) and the ones answered wrong at the first try (`missed`). */
type GameResult = { game: MiniGame; right: number; total: number; missed: string[]; practised: string[] };

/** What the warm-up of a lesson showed: the phrases it tested and the ones missed; absent without a warm-up. */
export type WarmupOutcome = { practised: string[]; missed: string[] };

// The warm-up, in focus mode: the app's header and bottom bar are hidden (see onFocusMode), and
// each mini-game has the whole screen to itself, one after another, with no screen in between.
// At the top: ✕, the current game's name in the middle, and under them a thick bar with one step
// per task of that game only (each card, each sentence), filled green or orange as they are done.
// When the next game starts, the name flips over and the bar starts empty again. At the end, the
// scores of all.
function Warmup({ state, language, lessonTitle, onAskTutor, onRetry, onExit, onDone }: {
  state: WarmupState;
  language: string;
  lessonTitle: string;
  onAskTutor: AskTutor;
  onRetry: () => void;
  onExit: () => void;
  onDone: (outcome: WarmupOutcome) => void;
}) {
  const { t } = useI18n();
  const [gameIndex, setGameIndex] = useState(0);
  const [steps, setSteps] = useState<boolean[]>([]); // right or wrong, per task of the current game
  const [task, setTask] = useState<TutorTask | null>(null); // the task on screen, for the helper
  const [results, setResults] = useState<GameResult[]>([]);
  // While the helper is open, the clock of the speed round stands still.
  const [helperOpen, setHelperOpen] = useState(false);
  // After the last task of a game, a short pause: the last step fills before the next game comes.
  const [closing, setClosing] = useState(false);
  const closeTimer = useRef<number>();
  useEffect(() => () => window.clearTimeout(closeTimer.current), []);

  const plan = state.status === "ready" ? state.plan : null;
  const games = plan?.games ?? [];
  const finished = plan !== null && gameIndex >= games.length;
  const game = plan && !finished ? games[gameIndex] : null;
  const total = plan && game ? (game === "build" ? plan.builds.length : game === "speed" ? speedCount(plan.phrases.length) : plan.phrases.length) : 0;

  function step(right: boolean) {
    setSteps((current) => [...current, right]);
  }
  function finishGame(result: GameResult) {
    if (closing) return;
    setClosing(true);
    logActivity("warmup", `${quoted(lessonTitle)}, game ${result.game}: ${result.right}/${result.total} right${result.missed.length > 0 ? `; wrong: ${result.missed.join(", ")}` : ""}`);
    setResults((current) => [...current, result]);
    closeTimer.current = window.setTimeout(() => {
      setGameIndex((current) => current + 1);
      setSteps([]);
      setClosing(false);
    }, 750);
  }

  return (
    <section className={`learn-screen warmup ${closing ? "closing" : ""}`}>
      <div className="warmup-top">
        <button className="warmup-close" type="button" aria-label={t("warmup.exit")} onClick={onExit}><CloseIcon size={26} /></button>
        {/* Keyed by the game, so the name flips over when the next game starts. */}
        {game && (
          <h2 key={gameIndex} className="game-name">
            <GameIcon game={game} size={24} />
            {t(gameInfo[game].name)}
          </h2>
        )}
        {/* Keyed by the task, so the helper starts a new conversation (and closes) for the next one. */}
        {game && task ? (
          <Helper key={`${task.game}|${task.phrase}|${task.sentence ?? ""}`} task={task} lessonTitle={lessonTitle} language={language} onAsk={onAskTutor} onOpenChange={setHelperOpen} />
        ) : <span aria-hidden="true" />}
      </div>
      {/* Keyed by the game, so the bar starts empty and its steps pop in again for the next game. */}
      {game && (
        <div key={`bar-${gameIndex}`} className="step-bar" role="progressbar" aria-label={t(gameInfo[game].name)} aria-valuemin={0} aria-valuemax={total} aria-valuenow={steps.length}>
          {Array.from({ length: total }, (_, index) => (
            <span key={index} style={{ "--order": index } as CSSProperties} className={index < steps.length ? (steps[index] ? "right" : "wrong") : ""} />
          ))}
        </div>
      )}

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
      {plan && game === "cards" && <CardsGame key={`game-${gameIndex}`} phrases={plan.phrases} language={language} onStep={step} onTask={setTask} onFinish={finishGame} />}
      {plan && game === "build" && <BuildGame key={`game-${gameIndex}`} exercises={plan.builds} language={language} onStep={step} onTask={setTask} onFinish={finishGame} />}
      {plan && game === "match" && <MatchGame key={`game-${gameIndex}`} phrases={plan.phrases} language={language} onStep={step} onTask={setTask} onFinish={finishGame} />}
      {plan && game === "speed" && <SpeedGame key={`game-${gameIndex}`} phrases={plan.phrases} language={language} paused={helperOpen} onStep={step} onTask={setTask} onFinish={finishGame} />}
      {finished && <WarmupSummary results={results} onDone={() => onDone({ practised: Array.from(new Set(results.flatMap((result) => result.practised))), missed: Array.from(new Set(results.flatMap((result) => result.missed))) })} />}
    </section>
  );
}

// ---------------------------------------------------------------- one lesson: the simulation

// A line written out letter by letter (at once when motion is reduced).
function useTypewriter(text: string, speed = 32) {
  const [count, setCount] = useState(0);
  useEffect(() => {
    if (!text) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      setCount(text.length);
      return;
    }
    setCount(0);
    const timer = window.setInterval(() => setCount((current) => Math.min(current + 1, text.length)), speed);
    return () => window.clearInterval(timer);
  }, [text, speed]);
  // An empty line counts as written out at once.
  return { shown: text.slice(0, count), done: count >= text.length };
}

type ChatLine = { from: "partner" | "you"; line: SpokenLine };

// The simulation, in focus mode: no briefing, the learner is dropped straight into the scene. Its
// line is written out, the other person comes, and then one small goal at a time: the goal, four
// answers to pick from (each can be heard first), and after the right one the learner says it aloud
// and the AI says how it sounded (this can be skipped), then the partner's reply, as in a chat. A wrong
// answer shakes and a short line says why, until the right one is found. The end shows in the chat.
function SimulationView({ lesson, state, language, onRetry, onAskTutor, onCheckSpeech, speaking, onSpeakingOff, onExit, onFinished, onDone }: {
  lesson: Lesson;
  state: SimulationState;
  language: string;
  onRetry: () => void;
  onAskTutor: AskTutor;
  onCheckSpeech: CheckSpeech;
  /** Whether the learner says the chosen line aloud; off skips that part. */
  speaking: boolean;
  /** Turns speaking off for the rest of this lesson. */
  onSpeakingOff: () => void;
  onExit: () => void;
  /** The conversation or document is done: the lesson counts as finished. */
  onFinished: () => void;
  onDone: () => void;
}) {
  const { t } = useI18n();
  const simulation = state.status === "ready" ? state.simulation : null;
  const steps = simulation?.steps ?? [];
  const scene = useTypewriter(simulation?.scene ?? "");
  // intro: the scene is written out and the partner comes; play: one goal after another; done: the end.
  const [phase, setPhase] = useState<"intro" | "play" | "done">("intro");
  const [partnerShown, setPartnerShown] = useState(false);
  const [chat, setChat] = useState<ChatLine[]>([]);
  const [typing, setTyping] = useState(false);
  const [step, setStep] = useState(0);
  const [missed, setMissed] = useState<number[]>([]); // the wrong answers tried at this goal
  const [results, setResults] = useState<boolean[]>([]); // per goal reached: right at the first try or not
  const wrongTried = useRef<string[]>([]); // every wrong answer tried, for the activity log
  const [answered, setAnswered] = useState(false); // the right answer is given; the reply is on its way
  const [saying, setSaying] = useState<SpokenLine | null>(null); // the right answer, to be said aloud
  const [confirmOff, setConfirmOff] = useState(false); // the "turn speaking off?" question is open
  const [check, setCheck] = useState<{ status: "checking" } | { status: "done"; result: PronunciationResult } | { status: "error"; error: string } | null>(null);
  const timers = useRef<number[]>([]);
  const end = useRef<HTMLDivElement>(null);
  useEffect(() => () => timers.current.forEach((timer) => window.clearTimeout(timer)), []);
  const later = (delay: number, run: () => void) => { timers.current.push(window.setTimeout(run, delay)); };
  const lang = speechCode(language);
  const partner = simulation?.partner;
  const who = partner ? `${partner.role} ${partner.name}`.trim() : "";
  const initial = partner?.name.charAt(0).toUpperCase() ?? "";

  // The partner types for a moment, then their line appears and is read aloud.
  function partnerSays(line: SpokenLine, then: () => void) {
    setTyping(true);
    later(1000, () => {
      setTyping(false);
      setChat((current) => [...current, { from: "partner", line }]);
      later(500, then);
    });
  }

  // When the scene is written out: the partner comes, maybe says the first line, then the first goal.
  useEffect(() => {
    if (!scene.done || !simulation || phase !== "intro") return;
    later(350, () => {
      setPartnerShown(true);
      later(650, () => {
        if (simulation.opening) partnerSays(simulation.opening, () => setPhase("play"));
        else setPhase("play");
      });
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [scene.done, simulation]);

  // The newest line, or the goal under it, stays in view.
  useEffect(() => {
    end.current?.scrollIntoView({ behavior: "smooth", block: "end" });
  }, [chat, typing, phase, step, partnerShown, missed, saying, check]);

  // The spoken try goes to the AI, which says how it sounded.
  const recorder = useRecorder((audio) => {
    if (!saying) return;
    setCheck({ status: "checking" });
    onCheckSpeech({ audio, line: { text: saying.text, pronunciation: saying.pronunciation }, language })
      .then((result) => {
        logActivity("simulation", `Said ${quoted(saying.text)} aloud: ${result.grade}; heard ${quoted(result.heard)}`);
        setCheck({ status: "done", result });
      })
      .catch((problem: unknown) => setCheck({ status: "error", error: problem instanceof Error ? problem.message : t("errors.aiFailed") }));
  });

  const current = phase === "play" ? steps[step] : undefined;
  function choose(index: number) {
    if (!current || answered || missed.includes(index)) return;
    const option = current.options[index];
    if (!option.right) {
      wrongTried.current.push(option.text);
      setMissed((tried) => [...tried, index]);
      return;
    }
    setAnswered(true);
    setChat((list) => [...list, { from: "you", line: option }]);
    setResults((list) => [...list, missed.length === 0]);
    // Nothing is read aloud by itself (only with the play buttons). Now you say it yourself, or
    // (with speaking off or without a microphone) the partner answers.
    if (speaking && canRecord()) later(600, () => setSaying(option));
    else later(1100, () => partnerReplies(current));
  }

  // The partner answers the goal just reached, then the next goal comes, or the end.
  function partnerReplies(goal: SimulationStep) {
    partnerSays(goal.reply, () => {
      if (step + 1 < steps.length) {
        setStep(step + 1);
        setMissed([]);
        setAnswered(false);
      } else {
        setPhase("done");
      }
    });
  }

  // Speaking off for the whole lesson, after the learner confirmed it.
  function turnSpeakingOff() {
    setConfirmOff(false);
    onSpeakingOff();
    finishSaying();
  }

  // Done with saying the line (or skipped): the conversation goes on.
  function finishSaying() {
    recorder.cancel();
    setSaying(null);
    setCheck(null);
    if (current) later(250, () => partnerReplies(current));
  }

  // At the end: how the conversation went, and that the lesson is done.
  useEffect(() => {
    if (phase !== "done") return;
    const title = quoted(plainLessonTitle(lesson.title));
    const firstTry = results.filter(Boolean).length;
    const wrong = wrongTried.current.length > 0 ? `; wrong answers tried: ${wrongTried.current.map((text) => quoted(text, 40)).join(", ")}` : "";
    logActivity("simulation", `Conversation ${title}: ${firstTry}/${results.length} goals right at the first try${wrong}`);
    logActivity("lesson", `Lesson ${title} finished`);
    onFinished();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phase]);

  const lastMiss = current && missed.length > 0 ? current.options[missed[missed.length - 1]] : undefined;
  const helped = results.filter((right) => !right).length;
  // The helper knows the goal on screen, what the partner said last, the answers and a wrong one tried.
  const lastPartner = [...chat].reverse().find((item) => item.from === "partner")?.line;
  const task: TutorTask | null = current && !answered && !typing ? {
    game: "simulation",
    phrase: "",
    goal: current.goal,
    sentence: lastPartner?.text,
    pronunciation: lastPartner?.pronunciation,
    translation: lastPartner?.translation,
    options: current.options.map((option) => option.text),
    chosen: lastMiss?.text,
    stage: lastMiss ? "wrong" : "before"
  } : null;
  return (
    <section className="learn-screen simulation">
      <div className="warmup-top">
        <button className="warmup-close" type="button" aria-label={t("sim.exit")} onClick={onExit}><CloseIcon size={26} /></button>
        <span aria-hidden="true" />
        {/* Keyed by the goal, so the helper starts a new conversation (and closes) for the next one. */}
        {task ? <Helper key={step} task={task} lessonTitle={plainLessonTitle(lesson.title)} language={language} onAsk={onAskTutor} onOpenChange={() => undefined} /> : <span aria-hidden="true" />}
      </div>
      {simulation && (
        <div className="step-bar" role="progressbar" aria-label={t("sim.goals", { count: steps.length })} aria-valuemin={0} aria-valuemax={steps.length} aria-valuenow={results.length}>
          {steps.map((_, index) => (
            <span key={index} style={{ "--order": index } as CSSProperties} className={index < results.length ? (results[index] ? "right" : "wrong") : ""} />
          ))}
        </div>
      )}

      {state.status === "loading" && (
        <div className="warmup-waiting" aria-busy="true">
          <span className="skeleton short" />
          <span className="skeleton title" />
          <span className="skeleton" />
          <p>{t("sim.preparing")}</p>
        </div>
      )}
      {state.status === "error" && (
        <div className="warmup-waiting">
          <div className="error-banner">{state.error}</div>
          <button className="primary-button" type="button" onClick={onRetry}><span>{t("common.tryAgain")}</span><span aria-hidden="true">↻</span></button>
        </div>
      )}

      {simulation && partner && (
        <div className="sim-chat">
          <div className="sim-scene">
            <span className="encounter-icon sim-emoji" aria-hidden="true">{lesson.emoji}</span>
            <p aria-label={simulation.scene}>
              <span aria-hidden="true">{scene.shown}</span>
              <span className={`sim-caret ${scene.done ? "hidden" : ""}`} aria-hidden="true" />
            </p>
            {partnerShown && (
              <span className="sim-partner"><span className="sim-avatar" aria-hidden="true">{initial}</span>{partner.name} · {partner.role}</span>
            )}
          </div>

          {chat.map((item, index) => (item.from === "partner"
            ? <PartnerLine key={index} line={item.line} who={who} initial={initial} language={language} />
            : (
              <div key={index} className="sim-row you">
                <div className="sim-bubble">
                  <span className="sim-line" lang={lang}>{item.line.text}</span>
                  <span className="sim-pronunciation">{readAs(language, item.line.pronunciation)}</span>
                </div>
              </div>
            )))}
          {typing && (
            <div className="sim-row partner">
              <span className="sim-avatar" aria-hidden="true">{initial}</span>
              <span className="sim-bubble typing" role="status" aria-label={t("sim.typing", { name: partner.name })}><span /><span /><span /></span>
            </div>
          )}

          {saying && (
            <div className="sim-say" role="group" aria-label={t("sim.sayIt")}>
              <button type="button" className="sim-say-off" aria-label={t("sim.turnOff")} onClick={() => { recorder.cancel(); setConfirmOff(true); }}>
                <MoreIcon size={18} />
              </button>
              <span className="eyebrow learn-label">{t("sim.sayIt")}</span>
              {check?.status === "done" ? (
                <div className={`sim-check ${check.result.grade}`} role="status">
                  <strong>{t(gradeLabels[check.result.grade])}</strong>
                  {check.result.heard && <small>{t("sim.heard")} <span lang={lang}>{check.result.heard}</span></small>}
                  <p>{check.result.feedback}</p>
                </div>
              ) : check?.status === "checking" ? (
                <p className="sim-say-hint" role="status" aria-busy="true">{t("sim.checking")}</p>
              ) : (
                <>
                  <button type="button" className={`sim-mic ${recorder.recording ? "recording" : ""}`} aria-label={recorder.recording ? t("sim.stopRecording") : t("sim.record")} onClick={() => (recorder.recording ? recorder.stop() : void recorder.start())}>
                    <MicIcon size={30} />
                  </button>
                  <p className="sim-say-hint">{recorder.recording ? t("sim.recording") : t("sim.tapToSpeak")}</p>
                  {(recorder.error || check?.status === "error") && (
                    <p className="sim-say-error" role="alert">{recorder.error || (check?.status === "error" ? check.error : "")}</p>
                  )}
                </>
              )}
              {check?.status !== "checking" && (
                <div className="sim-say-actions">
                  {check?.status === "done" ? (
                    <>
                      <button type="button" className="sim-say-again" onClick={() => setCheck(null)}>{t("common.tryAgain")}</button>
                      <button type="button" className="primary-button" onClick={finishSaying}><span>{t("sim.continue")}</span><span aria-hidden="true">→</span></button>
                    </>
                  ) : (
                    <button type="button" className="sim-skip" onClick={finishSaying}>{t("sim.skip")}</button>
                  )}
                </div>
              )}
            </div>
          )}

          {confirmOff && (
            <div className="info-overlay" onClick={() => setConfirmOff(false)}>
              <div className="info-dialog speak-off-dialog" role="alertdialog" aria-modal="true" aria-labelledby="speak-off-title" onClick={(event) => event.stopPropagation()}>
                <h2 id="speak-off-title">{t("sim.offTitle")}</h2>
                <p>{t("sim.offText")}</p>
                <div className="speak-off-actions">
                  <button type="button" className="sim-say-again" onClick={() => setConfirmOff(false)}>{t("sim.offCancel")}</button>
                  <button type="button" className="primary-button" onClick={turnSpeakingOff}>{t("sim.offConfirm")}</button>
                </div>
              </div>
            </div>
          )}

          {current && !answered && !typing && (
            <div key={step} className="sim-turn">
              <div className="sim-goal">
                <span className="eyebrow learn-label">{t("sim.goal", { current: step + 1, total: steps.length })}</span>
                <strong>{current.goal}</strong>
              </div>
              <p className="sim-prompt">{t("sim.prompt")}</p>
              {lastMiss && (
                <p key={missed.length} className="sim-guide" role="status">
                  <span aria-hidden="true">✦</span> {lastMiss.why} {t("sim.retry")}
                </p>
              )}
              <div className="sim-options">
                {current.options.map((option, index) => (
                  // Each answer can be heard before it is chosen; playing it does not choose it.
                  <div key={option.text} className="sim-option-row">
                    <button type="button" className={`sim-option ${missed.includes(index) ? "missed" : ""}`} disabled={missed.includes(index)} onClick={() => choose(index)}>
                      <span lang={lang}>{option.text}</span>
                      <small>{readAs(language, option.pronunciation)}</small>
                    </button>
                    {canSpeak() && (
                      <button type="button" className="sim-option-listen" aria-label={t("sim.listenOption", { line: option.text })} onClick={() => speak(option.text, language)}>
                        <SpeakerIcon size={20} />
                      </button>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}

          {phase === "done" && (
            <div className="sim-result">
              <span className="sim-result-seal" aria-hidden="true"><CheckIcon size={28} /></span>
              <strong>{t("sim.done")}</strong>
              <small>{t("sim.goals", { count: steps.length })} · {helped > 0 ? t("sim.helped", { count: helped }) : t("sim.flawless")}</small>
              <button className="primary-button" type="button" onClick={onDone}>
                <span>{t("sim.finish")}</span>
                <span aria-hidden="true">→</span>
              </button>
            </div>
          )}
          <div ref={end} />
        </div>
      )}
    </section>
  );
}

// ---------------------------------------------------------------- one lesson: the document simulation

/** The document as text for the helper: every part with its id, text, pronunciation, meaning and price. */
function documentAsText(document: SimulationDocument) {
  const line = (part: DocumentText, id = "", price = 0) => `${id ? `[${id}] ` : ""}${part.text} (${part.pronunciation}) = ${part.meaning}${price ? ` · ${price}` : ""}`;
  return [line(document.title), ...document.sections.flatMap((section) => [line(section.heading, section.id), ...section.items.map((item) => `  ${line(item, item.id, item.price)}`)])].join("\n");
}

// Beginners see the pronunciation under every part of a document; from the intermediate level on,
// only when they hold a part.
const showsPronunciation = (level: string) => !/intermediate|advanced/i.test(level);

type DocumentPart = { part: DocumentText; price: number; section?: string };

// The document simulation, in focus mode: after the line of the scene the document comes and stays
// at the top; below it one task after another, from finding a part (tapped right in the document)
// to reading, a yes/no question with its proof, and a small decision. Holding a part shows what it
// means (counted as help). A wrong tap says what was tapped; after two misses the right part glows.
function DocumentView({ lesson, scene: sceneLine, document, tasks, language, level, onAskTutor, onExit, onFinished, onDone }: {
  lesson: Lesson;
  scene: string;
  document: SimulationDocument;
  tasks: DocumentTask[];
  language: string;
  level: string;
  onAskTutor: AskTutor;
  onExit: () => void;
  /** The conversation or document is done: the lesson counts as finished. */
  onFinished: () => void;
  onDone: () => void;
}) {
  const { t } = useI18n();
  const scene = useTypewriter(sceneLine);
  const [shown, setShown] = useState(false); // the document has come
  const [index, setIndex] = useState(0);
  const [results, setResults] = useState<boolean[]>([]); // per task: right without help or not
  const [misses, setMisses] = useState(0);
  const [helped, setHelped] = useState(false);
  const [flash, setFlash] = useState<{ id: string; right: boolean } | null>(null);
  const [note, setNote] = useState("");
  const [tried, setTried] = useState<number[]>([]); // wrong options of a read or yes/no question
  const [proving, setProving] = useState(false); // check: answered right, now tap where it shows
  const [picked, setPicked] = useState<string[]>([]); // decide: the items chosen
  const [revealed, setRevealed] = useState<string[]>([]); // what glows after two misses
  const [solved, setSolved] = useState(false);
  const [finished, setFinished] = useState(false);
  const [expanded, setExpanded] = useState(false);
  const [peek, setPeek] = useState<string | null>(null); // the part held, with its meaning
  const pressTimer = useRef<number>();
  const pressed = useRef(false); // a hold shows the meaning and is not a tap
  const flashTimer = useRef<number>();
  const dock = useRef<HTMLDivElement>(null);
  useEffect(() => () => {
    window.clearTimeout(pressTimer.current);
    window.clearTimeout(flashTimer.current);
  }, []);
  const lang = speechCode(language);
  const romanised = needsPronunciation(language);
  const pronunciation = romanised && showsPronunciation(level);
  const task = shown && !finished ? tasks[index] : undefined;

  const parts = new Map<string, DocumentPart>();
  document.sections.forEach((section) => {
    parts.set(section.id, { part: section.heading, price: 0 });
    section.items.forEach((item) => parts.set(item.id, { part: item, price: item.price, section: section.id }));
  });
  const hits = (id: string, targets: string[]) => targets.includes(id) || targets.includes(parts.get(id)?.section ?? "");
  const total = picked.reduce((sum, id) => sum + (parts.get(id)?.price ?? 0), 0);

  // When the line of the scene is written out, the document comes, and with it the first task.
  useEffect(() => {
    if (!scene.done || shown) return;
    const timer = window.setTimeout(() => setShown(true), 450);
    return () => window.clearTimeout(timer);
  }, [scene.done, shown]);
  // The newest part of the task stays in view.
  useEffect(() => {
    dock.current?.scrollTo({ top: dock.current.scrollHeight, behavior: "smooth" });
  }, [index, solved, proving, note, finished, picked.length]);

  function blink(id: string, right: boolean) {
    window.clearTimeout(flashTimer.current);
    setFlash({ id, right });
    if (!right) flashTimer.current = window.setTimeout(() => setFlash(null), 700);
  }
  // One item from each section of pickFrom, the cheapest: a choice that always fits the budget.
  function solutionOf(current: DocumentTask) {
    if (current.pickFrom.length === 0) return current.targets;
    return current.pickFrom.flatMap((id) => {
      const section = document.sections.find((item) => item.id === id);
      const priced = section?.items.filter((item) => item.price > 0) ?? [];
      return priced.length > 0 ? [priced.reduce((low, item) => (item.price < low.price ? item : low)).id] : [];
    });
  }
  function miss(message: string) {
    if (!task) return;
    const count = misses + 1;
    setMisses(count);
    if (count < 2) {
      setNote(`${message} ${t("sim.retry")}`.trim());
      return;
    }
    // Two misses: the way is shown, and the task counts as done with help.
    setHelped(true);
    const choosing = task.kind === "read" || (task.kind === "check" && !proving);
    setRevealed(choosing ? [`option:${task.answer}`] : task.kind === "decide" ? solutionOf(task) : task.targets);
    setNote(`${task.why} ${t(choosing ? "doc.pickHighlighted" : "doc.tapHighlighted")}`.trim());
  }
  function solve() {
    setSolved(true);
    setResults((list) => [...list, misses === 0 && !helped]);
    setNote("");
    setRevealed([]);
  }
  function next() {
    if (index + 1 >= tasks.length) {
      const title = quoted(plainLessonTitle(lesson.title));
      logActivity("simulation", `Document ${title}: ${results.filter(Boolean).length}/${tasks.length} tasks right without help`);
      logActivity("lesson", `Lesson ${title} finished`);
      onFinished();
      setFinished(true);
      return;
    }
    setIndex(index + 1);
    setMisses(0);
    setHelped(false);
    setFlash(null);
    setNote("");
    setTried([]);
    setProving(false);
    setPicked([]);
    setRevealed([]);
    setSolved(false);
  }

  function tapPart(id: string) {
    if (pressed.current) {
      pressed.current = false;
      return;
    }
    if (!task || solved) return;
    const found = parts.get(id);
    if (!found) return;
    if (task.kind === "decide") {
      if (!found.section) return; // a heading is not something to pick
      setPicked((current) => (current.includes(id) ? current.filter((item) => item !== id) : [...current, id]));
      return;
    }
    if (task.kind !== "find" && !(task.kind === "check" && proving)) return;
    if (hits(id, task.targets)) {
      blink(id, true);
      solve();
    } else {
      blink(id, false);
      miss(t("doc.thatIs", { text: found.part.text, meaning: found.part.meaning }));
    }
  }
  function choose(option: number) {
    if (!task || solved || tried.includes(option)) return;
    if (option === task.answer) {
      setTried([]);
      setRevealed([]);
      if (task.kind === "check") {
        setProving(true);
        setNote("");
      } else {
        solve();
      }
      return;
    }
    setTried((current) => [...current, option]);
    miss("");
  }
  // A decision: one item from each section asked for, within the budget; or exactly the parts asked for.
  function judge(current: DocumentTask) {
    if (current.pickFrom.length === 0) {
      return picked.length === current.targets.length && current.targets.every((id) => picked.includes(id)) ? "" : t("doc.notQuite");
    }
    for (const sectionId of current.pickFrom) {
      const count = picked.filter((id) => parts.get(id)?.section === sectionId).length;
      const name = parts.get(sectionId)?.part.meaning ?? "";
      if (count === 0) return t("doc.missing", { what: name });
      if (count > 1) return t("doc.onlyOne", { what: name });
    }
    const extra = picked.find((id) => !current.pickFrom.includes(parts.get(id)?.section ?? ""));
    if (extra) return t("doc.notNeeded", { what: parts.get(extra)?.part.meaning ?? "" });
    if (current.budget > 0 && total > current.budget) return t("doc.overBudget", { total, budget: current.budget });
    return "";
  }
  function submit() {
    if (!task || solved) return;
    const verdict = judge(task);
    if (verdict) miss(verdict);
    else solve();
  }

  // Holding a part shows its meaning (and pronunciation) for a moment.
  function pressStart(id: string) {
    pressed.current = false;
    window.clearTimeout(pressTimer.current);
    pressTimer.current = window.setTimeout(() => {
      pressed.current = true;
      setPeek(id);
      if (task && !solved) setHelped(true);
      window.setTimeout(() => setPeek((current) => (current === id ? null : current)), 2600);
    }, 450);
  }
  const pressEnd = () => window.clearTimeout(pressTimer.current);
  const partProps = (id: string) => ({
    type: "button" as const,
    onPointerDown: () => pressStart(id),
    onPointerUp: pressEnd,
    onPointerLeave: pressEnd,
    onPointerCancel: pressEnd,
    onContextMenu: (event: MouseEvent) => event.preventDefault(),
    onClick: () => tapPart(id)
  });
  const stateOf = (id: string) => {
    if (flash?.id === id) return flash.right ? "right" : "miss";
    if (revealed.includes(id)) return "reveal";
    if (picked.includes(id)) return solved ? "right" : "picked";
    return "";
  };
  const peekOf = (part: DocumentText) => <span className="doc-peek">{pronunciation || !romanised ? "" : `${part.pronunciation} · `}{part.meaning}</span>;

  const tutorTask: TutorTask | null = task && !solved ? {
    game: "simulation",
    phrase: "",
    goal: task.prompt,
    document: documentAsText(document),
    options: task.kind === "read" ? task.options : undefined,
    stage: misses > 0 ? "wrong" : "before"
  } : null;
  const hint = !task ? "" : task.kind === "find" ? "doc.tapHint" : task.kind === "read" ? "doc.pickAnswer" : task.kind === "check" ? (proving ? "doc.tapEvidence" : "doc.yesNo") : "doc.pickItems";
  const helpedCount = results.filter((right) => !right).length;

  return (
    <section className="learn-screen doc-sim">
      <div className="warmup-top">
        <button className="warmup-close" type="button" aria-label={t("sim.exit")} onClick={onExit}><CloseIcon size={26} /></button>
        <span aria-hidden="true" />
        {tutorTask ? <Helper key={index} task={tutorTask} lessonTitle={plainLessonTitle(lesson.title)} language={language} onAsk={onAskTutor} onOpenChange={() => undefined} /> : <span aria-hidden="true" />}
      </div>
      <div className="step-bar" role="progressbar" aria-label={t("doc.tasks", { count: tasks.length })} aria-valuemin={0} aria-valuemax={tasks.length} aria-valuenow={results.length}>
        {tasks.map((_, item) => (
          <span key={item} style={{ "--order": item } as CSSProperties} className={item < results.length ? (results[item] ? "right" : "wrong") : ""} />
        ))}
      </div>

      <div className={`doc-scene ${shown ? "small" : ""}`}>
        {!shown && <span className="encounter-icon sim-emoji" aria-hidden="true">{lesson.emoji}</span>}
        <p aria-label={sceneLine}>
          <span aria-hidden="true">{scene.shown}</span>
          <span className={`sim-caret ${scene.done ? "hidden" : ""}`} aria-hidden="true" />
        </p>
      </div>

      {shown && (
        <div className={`sim-doc ${document.style} ${expanded ? "expanded" : ""}`}>
          <div className="doc-paper">
            <div className="doc-title">
              <strong lang={lang}>{document.title.text}</strong>
              {pronunciation && <small>{document.title.pronunciation}</small>}
            </div>
            {document.sections.map((section) => (
              <div key={section.id} className={`doc-section ${stateOf(section.id)}`}>
                <button className="doc-heading" {...partProps(section.id)}>
                  <span lang={lang}>{section.heading.text}</span>
                  {pronunciation && <small>{section.heading.pronunciation}</small>}
                  {peek === section.id && peekOf(section.heading)}
                </button>
                <div className="doc-items">
                  {section.items.map((item) => (
                    <button key={item.id} className={`doc-item ${stateOf(item.id)}`} {...partProps(item.id)}>
                      <span className="doc-item-name">
                        <span lang={lang}>{item.text}</span>
                        {pronunciation && <small>{item.pronunciation}</small>}
                      </span>
                      {document.style === "menu" && <span className="doc-leader" aria-hidden="true" />}
                      {item.price > 0 && <span className="doc-price">{item.price}</span>}
                      {peek === item.id && peekOf(item)}
                    </button>
                  ))}
                </div>
              </div>
            ))}
          </div>
          <div className="doc-bar">
            <small>{t("doc.holdHint")}</small>
            <button type="button" className="doc-expand" onClick={() => setExpanded(!expanded)}>{t(expanded ? "doc.shrink" : "doc.expand")}</button>
          </div>
        </div>
      )}

      <div className="doc-dock" ref={dock}>
        {task && (
          <div key={index} className="sim-turn">
            <div className="sim-goal">
              <span className="eyebrow learn-label">{t("doc.task", { current: index + 1, total: tasks.length })}</span>
              <strong>{task.prompt}</strong>
            </div>
            {!solved && <p className="sim-prompt">{t(hint as MessageKey)}</p>}
            {note && !solved && (
              <p key={`${misses}-${note}`} className="sim-guide" role="status"><span aria-hidden="true">✦</span> {note}</p>
            )}
            {!solved && task.kind === "read" && (
              <div className="sim-options">
                {task.options.map((option, item) => (
                  <button key={option} type="button" className={`sim-option doc-option ${tried.includes(item) ? "missed" : ""} ${revealed.includes(`option:${item}`) ? "reveal" : ""}`} disabled={tried.includes(item)} onClick={() => choose(item)}>
                    <span>{option}</span>
                  </button>
                ))}
              </div>
            )}
            {!solved && task.kind === "check" && !proving && (
              <div className="doc-yes-no">
                {[t("doc.yes"), t("doc.no")].map((label, item) => (
                  <button key={label} type="button" className={`sim-option doc-option ${tried.includes(item) ? "missed" : ""} ${revealed.includes(`option:${item}`) ? "reveal" : ""}`} disabled={tried.includes(item)} onClick={() => choose(item)}>
                    <span>{label}</span>
                  </button>
                ))}
              </div>
            )}
            {!solved && task.kind === "decide" && (
              <div className="doc-tray">
                <span className="eyebrow learn-label">{t("doc.yourPick")}</span>
                {picked.length === 0
                  ? <p className="doc-tray-empty">{t("doc.nothingYet")}</p>
                  : (
                    <ul>
                      {picked.map((id) => (
                        <li key={id}><span lang={lang}>{parts.get(id)?.part.text}</span>{(parts.get(id)?.price ?? 0) > 0 && <b>{parts.get(id)?.price}</b>}</li>
                      ))}
                    </ul>
                  )}
                {task.budget > 0 && <p className={`doc-total ${total > task.budget ? "over" : ""}`}>{t("doc.total", { total, budget: task.budget })}</p>}
                <button className="primary-button" type="button" disabled={picked.length === 0} onClick={submit}>
                  <span>{t("doc.check")}</span>
                  <span aria-hidden="true">✓</span>
                </button>
              </div>
            )}
            {solved && (
              <div className="exercise-feedback right" role="status">
                <strong>✓ {t("warmup.correct")}</strong>
                {task.why && <p>{task.why}</p>}
                <button className="primary-button" type="button" onClick={next} autoFocus>
                  <span>{t("warmup.next")}</span>
                  <span aria-hidden="true">→</span>
                </button>
              </div>
            )}
          </div>
        )}
        {finished && (
          <div className="sim-result">
            <span className="sim-result-seal" aria-hidden="true"><CheckIcon size={28} /></span>
            <strong>{t("doc.done")}</strong>
            <small>{t("doc.tasks", { count: tasks.length })} · {helpedCount > 0 ? t("sim.helped", { count: helpedCount }) : t("sim.flawless")}</small>
            <button className="primary-button" type="button" onClick={onDone}>
              <span>{t("sim.finish")}</span>
              <span aria-hidden="true">→</span>
            </button>
          </div>
        )}
      </div>
    </section>
  );
}

// A line of the partner: who says it, the line, its pronunciation, and on demand its translation.
function PartnerLine({ line, who, initial, language }: { line: SpokenLine; who: string; initial: string; language: string }) {
  const { t } = useI18n();
  const [translated, setTranslated] = useState(false);
  return (
    <div className="sim-row partner">
      <span className="sim-avatar" aria-hidden="true">{initial}</span>
      <div className="sim-bubble">
        <span className="sim-who">{who}</span>
        <span className="sim-line" lang={speechCode(language)}>{line.text}</span>
        <span className="phrase-pronunciation">{readAs(language, line.pronunciation)}</span>
        {translated && <span className="sim-translation">{line.translation}</span>}
        <span className="sim-bubble-actions">
          <button type="button" className="sim-translate" aria-expanded={translated} onClick={() => setTranslated(!translated)}>{t(translated ? "sim.hideTranslation" : "sim.translate")}</button>
          {canSpeak() && (
            <button type="button" className="sim-listen" aria-label={t("sim.listen")} onClick={() => speak(line.text, language)}><SpeakerIcon size={18} /></button>
          )}
        </span>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------- the helper of the warm-up

type HelperAction = { kind: TutorKind; icon: Icon; label: MessageKey; params?: Record<string, string> };

// Phrases written with Chinese characters, whose characters can be explained one by one.
const hasCharacters = (phrase: string) => /[\u3400-\u9fff]/.test(phrase);

// The actions pinned at the top of the helper: at most three, the ones the learner may need now.
function helperActions(task: TutorTask): HelperAction[] {
  const remember: HelperAction = { kind: "remember", icon: AnchorIcon, label: "tutor.remember" };
  if (task.game === "simulation" && task.document) return [{ kind: "hint", icon: BulbIcon, label: "tutor.whereToLook" }];
  if (task.game === "simulation") {
    // What to say, and what the other person just said (when they said something).
    const said: HelperAction[] = task.sentence
      ? [{ kind: "breakdown", icon: BookOpenIcon, label: "tutor.whatItMeans" }, { kind: "slow", icon: SpeakerIcon, label: "tutor.slowSentence" }]
      : [];
    return [{ kind: "hint", icon: BulbIcon, label: "tutor.whatToSay" }, ...said];
  }
  // Build: a hint before (reading the phrase aloud would give it away), the order after a mistake.
  if (task.game === "build") {
    if (task.stage === "before") return [{ kind: "hint", icon: BulbIcon, label: "tutor.hint" }];
    if (task.stage === "wrong") return [{ kind: "why", icon: QuestionIcon, label: "tutor.why" }, remember];
    return [{ kind: "breakdown", icon: BookOpenIcon, label: "tutor.breakdown" }, { kind: "example", icon: PlusIcon, label: "tutor.example" }, { kind: "real", icon: ChatIcon, label: "tutor.real" }];
  }
  // A flashcard, a phrase to match or a card of the speed round: one phrase.
  if (task.stage === "before") return [{ kind: "hint", icon: BulbIcon, label: "tutor.hint" }, { kind: "slow", icon: SpeakerIcon, label: "tutor.slow" }];
  if (task.stage === "wrong") return task.chosen
    ? [{ kind: "difference", icon: CompareIcon, label: "tutor.difference", params: { phrase: task.chosen } }, remember]
    : [remember, { kind: "real", icon: ChatIcon, label: "tutor.real" }];
  return [
    remember,
    ...(hasCharacters(task.phrase) ? [{ kind: "characters", icon: CharacterGridIcon, label: "tutor.characters" } as HelperAction] : []),
    { kind: "real", icon: ChatIcon, label: "tutor.real" }
  ];
}

// What "slowly" reads aloud: the phrase, or in the simulation what the other person said.
function slowText(task: TutorTask) {
  if (task.game === "simulation") return task.sentence ?? "";
  return task.phrase;
}

type HelperMessage = { role: "user" | "ai"; text: string; error?: boolean };

// ✦ Help: a bubble under its button, like the language picker. At the top the actions that fit
// the task on screen, below them a chat about that task. A new task starts a new conversation.
function Helper({ task, lessonTitle, language, onAsk, onOpenChange }: { task: TutorTask; lessonTitle: string; language: string; onAsk: AskTutor; onOpenChange: (open: boolean) => void }) {
  const { t } = useI18n();
  const [open, setOpen] = useState(false);
  const [messages, setMessages] = useState<HelperMessage[]>([]);
  const [question, setQuestion] = useState("");
  const [busy, setBusy] = useState(false);
  const chat = useRef<HTMLDivElement>(null);

  useEffect(() => {
    onOpenChange(open);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => () => onOpenChange(false), []);
  // The newest message stays in view.
  useEffect(() => {
    chat.current?.scrollTo({ top: chat.current.scrollHeight, behavior: "smooth" });
  }, [messages, busy]);
  // Escape closes the bubble.
  useEffect(() => {
    if (!open) return;
    const close = (event: KeyboardEvent) => { if (event.key === "Escape") setOpen(false); };
    window.addEventListener("keydown", close);
    return () => window.removeEventListener("keydown", close);
  }, [open]);

  async function ask(kind: TutorKind, label: string, text?: string) {
    if (busy) return;
    const conversation = messages.filter((message) => !message.error).map(({ role, text: said }) => ({ role, text: said }));
    setMessages((current) => [...current, { role: "user", text: label }]);
    if (kind === "slow") speak(slowText(task), language, 0.6);
    // A sentence read slowly needs nothing from the AI.
    if (kind === "slow" && task.game === "simulation") {
      setMessages((current) => [...current, { role: "ai", text: t("tutor.playing") }]);
      return;
    }
    setBusy(true);
    try {
      const answer = await onAsk({ kind, question: text, lessonTitle, task, conversation });
      setMessages((current) => [...current, { role: "ai", text: answer }]);
    } catch (reason: unknown) {
      setMessages((current) => [...current, { role: "ai", text: reason instanceof Error ? reason.message : t("errors.aiFailed"), error: true }]);
    } finally {
      setBusy(false);
    }
  }
  function send(event: React.FormEvent) {
    event.preventDefault();
    const asked = question.trim();
    if (!asked || busy) return;
    setQuestion("");
    void ask("question", asked, asked);
  }

  const lang = speechCode(language);
  return (
    <div className="helper">
      <button className={`helper-button ${open ? "open" : ""}`} type="button" aria-expanded={open} onClick={() => setOpen(!open)}>✦ {t("tutor.open")}</button>
      {open && (
        <>
          <div className="helper-backdrop" onClick={() => setOpen(false)} />
          <div className="helper-bubble" role="dialog" aria-label={t("tutor.title")}>
            <div className="helper-head">
              <span className="eyebrow learn-label">✦ {t("tutor.title")} · {task.goal ? <span>{task.goal}</span> : <span lang={lang}>{task.phrase}</span>}</span>
              <button className="helper-close" type="button" aria-label={t("common.close")} onClick={() => setOpen(false)}><CloseIcon size={18} /></button>
            </div>
            <div className="helper-actions">
              {helperActions(task).map((action) => {
                const label = t(action.label, action.params);
                return (
                  <button key={action.kind} type="button" className="helper-chip" disabled={busy} onClick={() => void ask(action.kind, label)}>
                    <action.icon size={17} /> {label}
                  </button>
                );
              })}
            </div>
            <div className="helper-chat" ref={chat} aria-live="polite">
              {messages.length === 0 && <p className="helper-empty">{t("tutor.empty")}</p>}
              {messages.map((message, index) => (
                message.role === "user"
                  ? <p key={index} className="helper-message user">{message.text}</p>
                  : <div key={index} className={`helper-message ai ${message.error ? "error" : ""}`}><Markdown text={message.text} /></div>
              ))}
              {busy && <p className="helper-message ai thinking">{t("tutor.thinking")}</p>}
            </div>
            <form className="helper-ask" onSubmit={send}>
              <input value={question} onChange={(event) => setQuestion(event.target.value)} placeholder={t("tutor.ask")} aria-label={t("tutor.ask")} maxLength={maxCustomPromptLength} />
              <button type="submit" aria-label={t("tutor.send")} disabled={busy || !question.trim()}>➤</button>
            </form>
          </div>
        </>
      )}
    </div>
  );
}

// 🃏 Flashcards: a tap flips the card (and reads the phrase aloud); then "Not yet" or "I know it".
// A card marked "Not yet" comes back once at the end, as in Anki. The first answer counts.
function CardsGame({ phrases, language, onStep, onTask, onFinish }: { phrases: WarmupPhrase[]; language: string; onStep: (right: boolean) => void; onTask: (task: TutorTask) => void; onFinish: (result: GameResult) => void }) {
  const { t } = useI18n();
  const [queue, setQueue] = useState(() => phrases.map((_, index) => index));
  const [position, setPosition] = useState(0);
  const [flipped, setFlipped] = useState(false);
  const firstAnswer = useRef<Record<number, boolean>>({});
  const lang = speechCode(language);
  const index = queue[position];
  const phrase = phrases[index];

  // The helper knows the card on screen and whether it has been turned.
  useEffect(() => {
    onTask({ game: "cards", phrase: phrase.target, meaning: phrase.meaning, pronunciation: phrase.pronunciation, stage: flipped ? "after" : "before" });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phrase, flipped]);

  function flip() {
    if (!flipped) speak(phrase.target, language);
    setFlipped(!flipped);
  }
  function rate(known: boolean) {
    // Only the first answer to a card is a step of the bar; a card coming back is not.
    const first = !(index in firstAnswer.current);
    if (first) {
      firstAnswer.current[index] = known;
      onStep(known);
    }
    const next = !known && first ? [...queue, index] : queue;
    if (position + 1 >= next.length) {
      const answers = firstAnswer.current;
      onFinish({
        game: "cards",
        right: phrases.filter((_, item) => answers[item]).length,
        total: phrases.length,
        missed: phrases.filter((_, item) => answers[item] === false).map((item) => item.target),
        practised: phrases.map((item) => item.target)
      });
      return;
    }
    setQueue(next);
    setPosition(position + 1);
    setFlipped(false);
  }

  return (
    <div className="game-body cards-game">
      <button key={position} type="button" className={`flip-card ${position > 0 ? "dealt" : ""} ${flipped ? "flipped" : ""}`} aria-label={flipped ? t("learn.hide") : t("learn.show")} onClick={flip}>
        <span className="flip-inner">
          <span className="flip-face front">
            {!phrase.isNew && <span className="flip-tag">↻ {t("warmup.review")}</span>}
            <strong lang={lang}>{phrase.target}</strong>
            <small>{t("cards.tapToFlip")}</small>
          </span>
          <span className="flip-face back">
            <strong lang={lang}>{phrase.target}</strong>
            <span className="phrase-pronunciation">{readAs(language, phrase.pronunciation)}</span>
            <span className="flip-meaning">{phrase.meaning}</span>
            {phrase.example && (
              <span className="flip-example">
                <span lang={lang}>{phrase.example}</span>
                {phrase.exampleMeaning && <small>{phrase.exampleMeaning}</small>}
              </span>
            )}
          </span>
        </span>
      </button>
      <div className={`card-rating ${flipped ? "shown" : ""}`}>
        <button className="rate-again" type="button" disabled={!flipped} onClick={() => rate(false)}>↻ {t("cards.notYet")}</button>
        <button className="rate-known" type="button" disabled={!flipped} onClick={() => rate(true)}>✓ {t("cards.know")}</button>
      </div>
    </div>
  );
}

// 🧩 Build the phrase: one phrase after another; its meaning is shown and the learner taps its
// pieces in the right order, then sees whether it was right and why.
function BuildGame({ exercises, language, onStep, onTask, onFinish }: { exercises: BuildExercise[]; language: string; onStep: (right: boolean) => void; onTask: (task: TutorTask) => void; onFinish: (result: GameResult) => void }) {
  const [step, setStep] = useState(0);
  const answers = useRef<boolean[]>([]);

  function answered(right: boolean) {
    answers.current = [...answers.current, right];
    onStep(right);
  }
  function next() {
    if (step + 1 < exercises.length) {
      setStep(step + 1);
      return;
    }
    const results = answers.current;
    onFinish({
      game: "build",
      right: results.filter(Boolean).length,
      total: exercises.length,
      missed: Array.from(new Set(exercises.filter((_, index) => results[index] === false).map((exercise) => exercise.phrase))),
      practised: Array.from(new Set(exercises.map((exercise) => exercise.phrase)))
    });
  }

  // Only the first phrase slides in with the game; the next ones just appear.
  return <BuildView key={step} exercise={exercises[step]} language={language} first={step === 0} onAnswered={answered} onTask={onTask} onNext={next} />;
}

// One build exercise: the meaning, the line the learner builds, and below it the pieces of the
// phrase with one or two extra ones, shuffled. A tap moves a piece up; a tap on a placed piece
// puts it back. When all the phrase's pieces are placed, the answer is checked.
function BuildView({ exercise, language, first, onAnswered, onTask, onNext }: { exercise: BuildExercise; language: string; first: boolean; onAnswered: (right: boolean) => void; onTask: (task: TutorTask) => void; onNext: () => void }) {
  const { t } = useI18n();
  const lang = speechCode(language);
  // Every piece keeps its own id, so two pieces with the same text stay apart.
  const [bank] = useState(() => shuffled([...exercise.pieces, ...exercise.extras].map((text, id) => ({ id, text }))));
  const [placed, setPlaced] = useState<number[]>([]);
  const built = placed.map((id) => bank.find((piece) => piece.id === id)?.text ?? "");
  const answered = placed.length === exercise.pieces.length;
  const right = answered && built.every((text, index) => text === exercise.pieces[index]);
  // Languages written with spaces get them between the pieces.
  const joiner = /\s/.test(exercise.phrase) ? " " : "";

  // The helper knows the pieces on screen, and once answered, the learner's order.
  useEffect(() => {
    onTask({
      game: "build",
      phrase: exercise.phrase,
      meaning: exercise.meaning,
      options: bank.map((piece) => piece.text),
      right: exercise.phrase,
      chosen: answered && !right ? built.join(joiner) : undefined,
      stage: !answered ? "before" : right ? "after" : "wrong"
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [exercise, answered]);

  // Checked once, when the last piece is placed; the phrase is then read aloud.
  useEffect(() => {
    if (!answered) return;
    onAnswered(right);
    speak(exercise.phrase, language);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [answered]);

  function place(id: number) {
    if (answered || placed.includes(id)) return;
    setPlaced([...placed, id]);
  }
  function takeBack(id: number) {
    if (answered) return;
    setPlaced(placed.filter((item) => item !== id));
  }

  return (
    <div className={`game-body exercise ${first ? "" : "next-step"}`}>
      <div className="exercise-question">
        {!exercise.isNew && <p className="eyebrow learn-label exercise-review">↻ {t("warmup.review")}</p>}
        <p className="build-meaning">{exercise.meaning}</p>
        <div className={`build-line ${answered ? (right ? "right" : "wrong") : ""}`} lang={lang}>
          {placed.map((id) => (
            <button key={id} type="button" className="build-piece placed" disabled={answered} onClick={() => takeBack(id)}>
              {bank.find((piece) => piece.id === id)?.text}
            </button>
          ))}
          {Array.from({ length: exercise.pieces.length - placed.length }, (_, index) => <span key={`slot-${index}`} className="build-slot" aria-hidden="true" />)}
        </div>
      </div>

      {!answered && (
        <div className="build-bank" lang={lang}>
          {bank.map((piece) => (
            <button key={piece.id} type="button" className={`build-piece ${placed.includes(piece.id) ? "used" : ""}`} disabled={placed.includes(piece.id)} onClick={() => place(piece.id)}>
              {piece.text}
            </button>
          ))}
        </div>
      )}

      {answered && (
        <div className={`exercise-feedback ${right ? "right" : "wrong"}`} role="status">
          <strong>{right ? `✓ ${t("warmup.correct")}` : `✗ ${t("warmup.wrong", { answer: exercise.phrase })}`}</strong>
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

// Match: the phrases on the left (each read aloud when tapped, with its pronunciation), their meanings
// shuffled on the right. A phrase and then its meaning, or the other way round: a right pair turns
// green and stays, a wrong one shakes. No clock. Five pairs at most at a time, in rounds; the first
// try of each phrase counts.
const matchRoundSize = 5;

/** The rounds of the match game: as even as they can be, five pairs at most each. */
function matchRounds(order: number[]) {
  const count = Math.ceil(order.length / matchRoundSize);
  const size = Math.ceil(order.length / count);
  return Array.from({ length: count }, (_, round) => order.slice(round * size, (round + 1) * size));
}

function shuffled<T>(items: readonly T[]) {
  const copy = [...items];
  for (let index = copy.length - 1; index > 0; index--) {
    const other = Math.floor(Math.random() * (index + 1));
    [copy[index], copy[other]] = [copy[other], copy[index]];
  }
  return copy;
}

function MatchGame({ phrases, language, onStep, onTask, onFinish }: { phrases: WarmupPhrase[]; language: string; onStep: (right: boolean) => void; onTask: (task: TutorTask) => void; onFinish: (result: GameResult) => void }) {
  // New and review phrases mixed, so a round is not only the older ones.
  const [rounds] = useState(() => matchRounds(shuffled(phrases.map((_, index) => index))));
  const [round, setRound] = useState(0);
  const firstTry = useRef<Record<number, boolean>>({});
  const pause = useRef<number>();
  useEffect(() => () => window.clearTimeout(pause.current), []);

  function tried(index: number, right: boolean) {
    if (index in firstTry.current) return;
    firstTry.current[index] = right;
    onStep(right);
  }
  function roundDone() {
    // The last pair stays green for a moment before the next round comes.
    if (round + 1 < rounds.length) {
      pause.current = window.setTimeout(() => setRound(round + 1), 600);
      return;
    }
    const tries = firstTry.current;
    onFinish({
      game: "match",
      right: phrases.filter((_, index) => tries[index]).length,
      total: phrases.length,
      missed: phrases.filter((_, index) => tries[index] === false).map((phrase) => phrase.target),
      practised: phrases.map((phrase) => phrase.target)
    });
  }

  return <MatchRound key={round} phrases={phrases} indices={rounds[round]} language={language} onTry={tried} onTask={onTask} onDone={roundDone} />;
}

type MatchPair = { phrase: number; meaning: number };

// One round of the match game. Phrases and meanings are named by the index of their phrase in the warm-up.
function MatchRound({ phrases, indices, language, onTry, onTask, onDone }: { phrases: WarmupPhrase[]; indices: number[]; language: string; onTry: (index: number, right: boolean) => void; onTask: (task: TutorTask) => void; onDone: () => void }) {
  // The meanings never start in the same order as the phrases.
  const [meanings] = useState(() => {
    const order = shuffled(indices);
    return indices.length > 1 && order.every((index, row) => index === indices[row]) ? [...order.slice(1), order[0]] : order;
  });
  const [pairs, setPairs] = useState<MatchPair[]>([]);
  const [phrase, setPhrase] = useState<number | null>(null);
  const [meaning, setMeaning] = useState<number | null>(null);
  const [miss, setMiss] = useState<MatchPair | null>(null);
  // The phrase the helper is about: the last one tapped (at first the top one).
  const [focus, setFocus] = useState(indices[0]);
  // Per phrase, the phrase whose meaning was wrongly taken for it last.
  const [confused, setConfused] = useState<Record<number, number>>({});
  const missTimer = useRef<number>();
  useEffect(() => () => window.clearTimeout(missTimer.current), []);
  const lang = speechCode(language);
  const phraseDone = (index: number) => pairs.some((pair) => pair.phrase === index);
  const meaningDone = (index: number) => pairs.some((pair) => pair.meaning === index);

  // The helper knows the phrase in focus: not matched yet, wrongly matched, or matched.
  useEffect(() => {
    const item = phrases[focus];
    const done = phraseDone(focus);
    const other = done ? undefined : confused[focus];
    onTask({
      game: "match",
      phrase: item.target,
      meaning: item.meaning,
      pronunciation: item.pronunciation,
      chosen: other === undefined ? undefined : phrases[other].target,
      stage: done ? "after" : other === undefined ? "before" : "wrong"
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [focus, pairs, confused]);

  function attempt(chosenPhrase: number, chosenMeaning: number) {
    setPhrase(null);
    setMeaning(null);
    // Two phrases may share a meaning: then either of them fits.
    const right = phrases[chosenPhrase].meaning === phrases[chosenMeaning].meaning;
    onTry(chosenPhrase, right);
    if (right) {
      setMiss(null);
      const next = [...pairs, { phrase: chosenPhrase, meaning: chosenMeaning }];
      setPairs(next);
      if (next.length === indices.length) onDone();
      return;
    }
    setConfused((current) => ({ ...current, [chosenPhrase]: chosenMeaning }));
    setMiss({ phrase: chosenPhrase, meaning: chosenMeaning });
    window.clearTimeout(missTimer.current);
    missTimer.current = window.setTimeout(() => setMiss(null), 600);
  }
  function tapPhrase(index: number) {
    if (phraseDone(index)) return;
    speak(phrases[index].target, language);
    setFocus(index);
    if (meaning !== null) attempt(index, meaning);
    else setPhrase(phrase === index ? null : index);
  }
  function tapMeaning(index: number) {
    if (meaningDone(index)) return;
    if (phrase !== null) attempt(phrase, index);
    else setMeaning(meaning === index ? null : index);
  }

  // One row per phrase and meaning, so the two columns line up.
  return (
    <div className="game-body match-game">
      <div className="match-board">
        {indices.map((phraseIndex, row) => {
          const meaningIndex = meanings[row];
          const phraseState = phraseDone(phraseIndex) ? "matched" : miss?.phrase === phraseIndex ? "miss" : phrase === phraseIndex ? "selected" : "";
          const meaningState = meaningDone(meaningIndex) ? "matched" : miss?.meaning === meaningIndex ? "miss" : meaning === meaningIndex ? "selected" : "";
          return [
            <button key={`phrase-${phraseIndex}`} type="button" className={`match-item phrase ${phraseState}`} aria-pressed={phrase === phraseIndex} disabled={phraseState === "matched"} onClick={() => tapPhrase(phraseIndex)}>
              {phraseState === "matched" && <span className="match-check"><CheckIcon size={14} /></span>}
              <strong lang={lang}>{phrases[phraseIndex].target}</strong>
              <small>{readAs(language, phrases[phraseIndex].pronunciation)}</small>
            </button>,
            <button key={`meaning-${meaningIndex}`} type="button" className={`match-item meaning ${meaningState}`} aria-pressed={meaning === meaningIndex} disabled={meaningState === "matched"} onClick={() => tapMeaning(meaningIndex)}>
              {meaningState === "matched" && <span className="match-check"><CheckIcon size={14} /></span>}
              {phrases[meaningIndex].meaning}
            </button>
          ];
        })}
      </div>
    </div>
  );
}

// Speed round: a phrase and a meaning, and a few seconds to say whether they belong together, with
// the buttons, a swipe (right: they do) or the arrow keys. About half of the meanings are right;
// the others belong to another phrase of the warm-up. Running out of time counts as wrong. After each
// answer the card shows the right meaning for a moment. Three right in a row show a streak.
const speedLength = 8;
const speedSeconds = 6;

/** How many cards a speed round has: eight, or more so that every phrase comes at least once. */
function speedCount(phrases: number) {
  return Math.max(speedLength, phrases);
}

type SpeedCard = { phrase: number; shown: number; match: boolean };

function speedCards(phrases: WarmupPhrase[]): SpeedCard[] {
  const all = phrases.map((_, index) => index);
  const count = speedCount(phrases.length);
  // Every phrase once in random order, then again, never the same phrase twice in a row.
  const order: number[] = [];
  while (order.length < count) {
    let next = shuffled(all);
    if (next.length > 1 && next[0] === order[order.length - 1]) next = [...next.slice(1), next[0]];
    order.push(...next);
  }
  const matches = shuffled(Array.from({ length: count }, (_, index) => index < Math.ceil(count / 2)));
  return order.slice(0, count).map((phrase, index) => {
    const others = all.filter((other) => phrases[other].meaning !== phrases[phrase].meaning);
    if (matches[index] || others.length === 0) return { phrase, shown: phrase, match: true };
    return { phrase, shown: others[Math.floor(Math.random() * others.length)], match: false };
  });
}

type SpeedAnswer = { right: boolean; timeUp: boolean };

function SpeedGame({ phrases, language, paused, onStep, onTask, onFinish }: { phrases: WarmupPhrase[]; language: string; paused: boolean; onStep: (right: boolean) => void; onTask: (task: TutorTask) => void; onFinish: (result: GameResult) => void }) {
  const { t } = useI18n();
  const [cards] = useState(() => speedCards(phrases));
  const [position, setPosition] = useState(0);
  const [answer, setAnswer] = useState<SpeedAnswer | null>(null);
  const [streak, setStreak] = useState(0);
  const [drag, setDrag] = useState(0);
  const dragStart = useRef<number | null>(null);
  const results = useRef<boolean[]>([]);
  const lang = speechCode(language);
  const card = cards[position];
  const phrase = phrases[card.phrase];
  const shown = phrases[card.shown].meaning;

  // The helper knows the card; after a wrong "they belong", also the phrase whose meaning it was.
  useEffect(() => {
    onTask({
      game: "speed",
      phrase: phrase.target,
      meaning: phrase.meaning,
      pronunciation: phrase.pronunciation,
      options: [shown],
      chosen: answer && !answer.right && !card.match ? phrases[card.shown].target : undefined,
      stage: !answer ? "before" : answer.right ? "after" : "wrong"
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [position, answer]);

  // After an answer, a moment to see it (longer when wrong), then the next card; never while the helper is open.
  useEffect(() => {
    if (!answer || paused) return;
    const timer = window.setTimeout(() => {
      if (position + 1 < cards.length) {
        setPosition(position + 1);
        setAnswer(null);
        return;
      }
      const answers = results.current;
      onFinish({
        game: "speed",
        right: answers.filter(Boolean).length,
        total: cards.length,
        missed: Array.from(new Set(cards.filter((_, index) => answers[index] === false).map((item) => phrases[item.phrase].target))),
        practised: Array.from(new Set(cards.map((item) => phrases[item.phrase].target)))
      });
    }, answer.right ? 650 : 1700);
    return () => window.clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [answer, paused]);

  /** "They belong together" (true), "they do not" (false), or the time ran out (null). */
  function decide(saysMatch: boolean | null) {
    if (answer) return;
    const right = saysMatch === card.match;
    results.current[position] = right;
    onStep(right);
    setStreak(right ? streak + 1 : 0);
    setAnswer({ right, timeUp: saysMatch === null });
    setDrag(0);
  }

  // The arrow keys answer too (not while typing to the helper).
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (paused || event.target instanceof HTMLInputElement) return;
      if (event.key === "ArrowLeft") decide(false);
      if (event.key === "ArrowRight") decide(true);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  function onPointerDown(event: PointerEvent<HTMLDivElement>) {
    if (answer || paused) return;
    dragStart.current = event.clientX;
    event.currentTarget.setPointerCapture(event.pointerId);
  }
  function onPointerMove(event: PointerEvent<HTMLDivElement>) {
    if (dragStart.current !== null) setDrag(event.clientX - dragStart.current);
  }
  function onPointerUp() {
    if (dragStart.current === null) return;
    dragStart.current = null;
    if (Math.abs(drag) > 90) decide(drag > 0);
    else setDrag(0);
  }

  const verdict = answer ? (answer.timeUp ? t("speed.timeUp") : answer.right ? t("warmup.correct") : t("speed.miss")) : "";
  return (
    <div className="game-body speed-game">
      {/* Keyed by the streak, so it pops at every new right answer in a row. */}
      <span key={`streak-${streak >= 3 ? streak : 0}`} className={`speed-streak ${streak >= 3 ? "shown" : ""}`} aria-hidden={streak < 3}>
        <BoltIcon size={16} /> {t("speed.streak", { count: streak })}
      </span>
      <div
        key={`card-${position}`}
        className={`speed-card ${position > 0 ? "dealt" : ""} ${dragStart.current !== null ? "dragging" : ""} ${answer ? (answer.right ? "right" : "wrong") : ""}`}
        style={drag ? { transform: `translateX(${drag}px)` } : undefined}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={onPointerUp}
      >
        {!phrase.isNew && <span className="flip-tag">↻ {t("warmup.review")}</span>}
        <span className="speed-verdict" role="status">{verdict}</span>
        <strong lang={lang}>{phrase.target}</strong>
        <span className="phrase-pronunciation">{readAs(language, phrase.pronunciation)}</span>
        <span className="speed-divider" aria-hidden="true" />
        <span className={`speed-meaning ${answer && !card.match ? "struck" : ""}`}>= {shown}{answer ? "" : " ?"}</span>
        {answer && !card.match && <span className="speed-real">= {phrase.meaning}</span>}
      </div>
      {/* The clock: a bar that runs out; it stops at an answer and stands still while the helper is open. */}
      <span className="speed-timer" aria-hidden="true">
        <span key={position} className={answer || paused ? "stopped" : ""} style={{ animationDuration: `${speedSeconds}s` }} onAnimationEnd={() => decide(null)} />
      </span>
      <div className="card-rating shown speed-answers">
        <button className={`speed-no ${drag < -40 ? "leaning" : ""}`} type="button" disabled={answer !== null} onClick={() => decide(false)}><CloseIcon size={20} /> {t("speed.no")}</button>
        <button className={`rate-known speed-yes ${drag > 40 ? "leaning" : ""}`} type="button" disabled={answer !== null} onClick={() => decide(true)}><CheckIcon size={20} /> {t("speed.yes")}</button>
      </div>
    </div>
  );
}

// The end of the warm-up, over the whole screen: a seal, the overall score, one large card per
// mini-game with its score and a bar of how it went, and the phrases worth another look.
function WarmupSummary({ results, onDone }: { results: GameResult[]; onDone: () => void }) {
  const { t } = useI18n();
  const missed = Array.from(new Set(results.flatMap((result) => result.missed)));
  const right = results.reduce((sum, result) => sum + result.right, 0);
  const total = results.reduce((sum, result) => sum + result.total, 0);
  const perfect = total > 0 && right === total;
  return (
    <div className="warmup-summary">
      <div className="summary-hero">
        <span className={`summary-seal ${perfect ? "perfect" : ""}`} aria-hidden="true">{perfect ? <StarIcon size={50} filled /> : <CheckIcon size={50} />}</span>
        <h2>{t("warmup.done")}</h2>
        <p>{perfect ? t("warmup.perfect") : t("summary.total", { correct: right, total })}</p>
      </div>

      <ul className="summary-games">
        {results.map((result, order) => (
          <li key={result.game} style={{ "--order": order } as CSSProperties}>
            <span className="icon-tile summary-game-icon"><GameIcon game={result.game} size={26} /></span>
            <span className="summary-game-copy">
              <strong>{t(gameInfo[result.game].name)}</strong>
              <span className="summary-meter" aria-hidden="true"><span style={{ transform: `scaleX(${result.total ? result.right / result.total : 0})` }} /></span>
            </span>
            <span className="summary-score">
              <b>{result.right}<small>/{result.total}</small></b>
              <small>{t(result.game === "cards" ? "summary.known" : "summary.correct")}</small>
            </span>
          </li>
        ))}
      </ul>

      {missed.length > 0 && (
        <div className="summary-missed">
          <span className="eyebrow learn-label">{t("warmup.toReview")}</span>
          <ul className="lesson-phrases">
            {missed.map((phrase) => <li key={phrase}>{phrase}</li>)}
          </ul>
        </div>
      )}

      <button className="primary-button summary-continue" type="button" onClick={onDone}>
        <span>{t("warmup.toSimulation")}</span>
        <span aria-hidden="true">→</span>
      </button>
    </div>
  );
}

// ---------------------------------------------------------------- learning settings

// The small line icons of Learn (from Icons.tsx), in the style of the rest of the app; only a
// lesson keeps its colourful emoji.
type Icon = ComponentType<{ size?: number }>;

const gameInfo = {
  cards: { icon: CardsIcon, name: "games.cards", rule: "games.cardsRule" },
  build: { icon: BlocksIcon, name: "games.build", rule: "games.buildRule" },
  match: { icon: LinkIcon, name: "games.match", rule: "games.matchRule" },
  speed: { icon: BoltIcon, name: "games.speed", rule: "games.speedRule" }
} as const satisfies Record<MiniGame, { icon: Icon; name: MessageKey; rule: MessageKey }>;

function GameIcon({ game, size }: { game: MiniGame; size: number }) {
  const GameGlyph = gameInfo[game].icon;
  return <GameGlyph size={size} />;
}


function SettingsButton({ onClick }: { onClick: () => void }) {
  const { t } = useI18n();
  return <button className="settings-button" type="button" aria-label={t("settings.open")} onClick={onClick}><SettingsIcon size={23} /></button>;
}

// How many games a warm-up plays, as an axis like the language level in the profile: Off, then 1
// to all games. The checkpoints can be tapped, and the range input makes the axis draggable.
function WarmupCountAxis({ value, gamesOn, onChange }: { value: number; gamesOn: number; onChange: (value: number) => void }) {
  const { t } = useI18n();
  const last = miniGames.length;
  const steps = Array.from({ length: last + 1 }, (_, step) => step);
  const percent = (step: number) => `${(step / last) * 100}%`;
  const label = (step: number) => (step === 0 ? t("settings.warmupOff") : String(step));
  const hint = value === 0 ? t("settings.warmupOffHint") : value > gamesOn ? t("settings.warmupFewOn") : t("settings.warmupCountHint", { count: value });
  return (
    <div className="warmup-count">
      <div className="level-axis">
        <div className="level-track" aria-hidden="true">
          <div className="level-fill" style={{ width: percent(value) }} />
          {steps.map((step) => <span key={step} className={`level-dot ${step <= value ? "reached" : ""} ${step === value ? "current" : ""}`} style={{ left: percent(step) }} />)}
        </div>
        <input className="level-range" type="range" min={0} max={last} step={1} value={value} onChange={(event) => onChange(Number(event.target.value))} aria-label={t("settings.warmupCount")} aria-valuetext={label(value)} />
        <div className="level-labels">
          {steps.map((step) => (
            <button key={step} className={`level-label ${step === value ? "current" : ""}`} type="button" tabIndex={-1} style={{ left: percent(step) }} onClick={() => onChange(step)}>{label(step)}</button>
          ))}
        </div>
      </div>
      <small className="settings-explain">{hint}</small>
    </div>
  );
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
          <span className="eyebrow learn-label">{t("settings.warmupCount")}</span>
        </div>
        <WarmupCountAxis value={practice.warmupGames} gamesOn={practice.games.length} onChange={(warmupGames) => onChange({ ...practice, warmupGames })} />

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
                <span className="icon-tile game-icon"><GameIcon game={game} size={24} /></span>
                <strong>{t(info.name)}</strong>
                <small>{t(info.rule)}</small>
              </button>
            );
          })}
        </div>
        {refused && <p className="settings-note" role="status">{t("settings.keepOne")}</p>}

        <button className="primary-button" type="button" onClick={onClose}>
          <span>{t("settings.done")}</span>
          <span aria-hidden="true">✓</span>
        </button>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------- my phrases (the Anki-style cards)

// One card face: the target phrase, or (when revealed) its meaning and pronunciation.
function CardFace({ card, revealed }: { card: Phrase; revealed: boolean }) {
  const { t } = useI18n();
  return (
    <>
      <strong>{card.target}</strong>
      {revealed ? (
        <>
          <span className="card-meaning">{card.meaning}</span>
          {card.pronunciation && <span className="pronunciation">{card.pronunciation}</span>}
        </>
      ) : (
        <span className="tap-hint">{t("learn.tapToReveal")}</span>
      )}
    </>
  );
}

function MyPhrases({ cards, status, markedAt, encounterCount, loading, error, onGenerate, onMark, onMove, onDelete }: PhrasesProps) {
  const { t } = useI18n();
  const [revealed, setRevealed] = useState(false);
  // The mistakes first: Again is the first list and opens by default, so the learner practises them.
  const [tab, setTab] = useState<CardStatus>("again");
  const [opened, setOpened] = useState<Phrase | null>(null); // card shown in the overlay
  const [openedRevealed, setOpenedRevealed] = useState(false);

  const current = cards.find((card) => !status[card.id]);
  // The lists show the most recently marked cards first.
  const byRecentMark = (a: Phrase, b: Phrase) => (markedAt[b.id] ?? 0) - (markedAt[a.id] ?? 0);
  const gotIt = cards.filter((card) => status[card.id] === "got-it").sort(byRecentMark);
  const again = cards.filter((card) => status[card.id] === "again").sort(byRecentMark);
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
          {/* Where this phrase is useful, taken from the encounter it comes from. */}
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
            <button className={`review-tab ${tab === "again" ? "active" : ""}`} type="button" aria-pressed={tab === "again"} onClick={() => setTab("again")}>
              ↻ {t("learn.again")} <b>{again.length}</b>
            </button>
            <button className={`review-tab ${tab === "got-it" ? "active" : ""}`} type="button" aria-pressed={tab === "got-it"} onClick={() => setTab("got-it")}>
              ✓ {t("learn.gotIt")} <b>{gotIt.length}</b>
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
