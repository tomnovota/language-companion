// The AI contract of the Language Companion POC.
//
// Every JSON shape that is sent to the model, and every shape the model returns, is defined
// here once: the domain model, the request the browser posts, the payload the model sees, and
// the result the model must produce with its JSON schema and runtime validator.
//
//   app/page.tsx                    builds CompanionRequest
//   app/api/companion/route.ts      validates it, builds the model payload, validates the result
//   app/api/companion/prompts.ts    system prompts for the same payloads
//   app/components/*                render Encounter and Phrase
//
// Add a field here first; the compiler then points at every place that has to handle it.

// ---------------------------------------------------------------- domain model

/** How the learner asked the AI to help: the prompt modes of the "How should AI help?" menu. */
export const scenarios = ["Translate only", "What should I do?", "Help me order", "Custom prompt"] as const;
export type Scenario = typeof scenarios[number];
/** The prompt mode selected when the app opens. */
export const defaultScenario: Scenario = "What should I do?";

export function isScenario(value: unknown): value is Scenario {
  return typeof value === "string" && (scenarios as readonly string[]).includes(value);
}

// Prompt modes of older versions of the app, as stored with saved encounters.
const legacyScenarios: Record<string, Scenario> = {
  Auto: "What should I do?",
  "Just translate": "Translate only",
  "Recommend for me": "Help me order",
  "Help me say it": "Help me order"
};

/** The prompt mode of a saved encounter, with the modes of older versions mapped to today's. */
export function scenarioOf(value: unknown): Scenario {
  if (isScenario(value)) return value;
  return (typeof value === "string" && legacyScenarios[value]) || defaultScenario;
}

/** The mini-games a warm-up is made of. */
export const miniGames = ["cards", "build", "match", "speed"] as const;
export type MiniGame = typeof miniGames[number];

/** The learner's settings for practising, chosen with the ⚙ on the Learn screen. */
/** The two kinds of simulation: talking with someone, or reading (or operating) something written. */
export const simulationKinds = ["conversation", "document"] as const;
export type SimulationKind = typeof simulationKinds[number];

/**
 * The simulation that fits where a lesson comes from: a photo (a menu, a notice, a machine) is
 * read as a document; typed text and a spoken conversation (Text and Talk, to become one part,
 * Translate) are played as a conversation. Without an encounter (a review or stay lesson) it is
 * undefined and the AI chooses from the lesson's topic.
 */
export function simulationKindFor(encounter?: Encounter): SimulationKind | undefined {
  if (!encounter) return undefined;
  return encounter.pages.some((page) => page.photo || page.thumbnail) ? "document" : "conversation";
}

export function isSimulationKind(value: unknown): value is SimulationKind {
  return typeof value === "string" && (simulationKinds as readonly string[]).includes(value);
}

export type PracticeSettings = {
  /** The pool the games of a warm-up are drawn from at random; never empty. */
  games: MiniGame[];
  /** How many games a warm-up plays (fewer when fewer are on); 0 = no warm-up. */
  warmupGames: number;
  // The kind of simulation is not a setting: it is chosen automatically for each lesson, and the
  // learner can switch it on the lesson's screen (see prepareSimulation in app/page.tsx).
};

export const defaultPractice: PracticeSettings = { games: [...miniGames], warmupGames: 2 };

/** The pair of languages for one translation. */
export type LanguagePair = { from: string; to: string };

/** The `from` value that lets the model work out which language the text is in. */
export const detectLanguage = "Detect";

/** How the learner marked a practised card. */
export type CardStatus = "got-it" | "again";

export type Message = {
  role: "user" | "ai";
  text: string;
  /** A small preview of the photo the learner attached to a question. Never sent back to the model. */
  image?: string;
  /** Storage path of the full photo attached to a question (Supabase bucket "photos"). */
  photo?: string;
};

/**
 * Everything the learner told the app about themselves. Sent to the model in full by both the
 * translate and the learn action, so a new field here reaches the AI without further changes.
 */
export type Profile = {
  native: string;
  learning: string;
  country: string;
  reason: string;
  level: string;
  nationality: string;
  age: string;
  occupation: string;
  note: string;
  /** Free-text request that shapes the AI's answers and cards ("Personalize Language Companion"). */
  feedback: string;
  /**
   * false only for a new account until the learner has chosen their native language on the
   * welcome screen; absent for accounts that existed before it. Not a string, so learnerForModel
   * never sends it to the model.
   */
  onboarded?: boolean;
  /** Practice settings; absent until the learner changes them. Not a string, so never sent to the model as part of the learner. */
  practice?: PracticeSettings;
  /** Custom prompts the learner saved under a name on the Translate screen. Not a string, so never sent to the model as part of the learner. */
  prompts?: SavedPrompt[];
};

/** A custom prompt of the Translate screen, saved under the learner's own name for later use. */
export type SavedPrompt = { id: string; name: string; text: string };
/** At most this many saved prompts, and names up to this long. */
export const maxSavedPrompts = 20;
export const maxPromptNameLength = 40;

/**
 * Usual roles of a piece of text in a scene; the result screen has a look for each. The model may
 * use any other short word when none fits (a stamp, a handwritten note, a QR caption…), and such a
 * piece is shown plainly with its role as a small tag.
 */
export const pieceRoles = ["title", "heading", "text", "item", "label", "field", "button", "note", "warning", "small", "me", "them"] as const;

/** Where a piece stands in its line of the scene. */
export const pieceAligns = ["start", "center", "end"] as const;
export type PieceAlign = typeof pieceAligns[number];

/**
 * One piece of text as it stands in the scene (a photo, or a line of a conversation): the original
 * and its translation side by side, so the two never have to be matched by the reader.
 */
export type TextPiece = {
  /** What the piece is in the scene: one of pieceRoles, or another short English word. */
  role: string;
  /** The text exactly as written, in the language of the scene. */
  original: string;
  /** Its translation, in the language of the translation. */
  translation: string;
  /** Romanisation of the original; only conversation lines have one (translations leave it out to save tokens). */
  pronunciation?: string;
  /** A number, price, time, date, size or code that belongs to the piece, exactly as written; "" when none. */
  value: string;
  /** Pieces with the same group stand together in one area of the scene (a box, a column, a section). */
  group: number;
  align: PieceAlign;
};

/** The plain text of pieces on one side, groups apart by an empty line: for the model and the lists. */
export function piecesAsText(pieces: TextPiece[], side: "original" | "translation") {
  const lines: string[] = [];
  pieces.forEach((piece, index) => {
    if (index > 0 && piece.group !== pieces[index - 1].group) lines.push("");
    lines.push([piece[side], piece.value].filter((part) => part.trim()).join(" "));
  });
  return lines.join("\n");
}

/** One translated photo (or the typed text): the text as met and its translation. */
export type EncounterPage = {
  /** Plain text: the text the learner met, typed or read from the photo. Built from pieces when there are any. */
  original: string;
  /** Plain text: the complete translation, in the learner's native language. Built from pieces when there are any. */
  translation: string;
  /** What the scene is, in a word or two of the native language (sign, menu, ticket machine…); shown as a label. */
  layout?: string;
  /** The text of the scene piece by piece, in reading order; the result screen shows these. */
  pieces?: TextPiece[];
  /** Small preview of the photo the page was read from. */
  thumbnail?: string;
  /** Storage path of the full photo the page was read from (Supabase bucket "photos"). */
  photo?: string;
};

/** Who spoke one line of a spoken conversation: the learner, or the person they talk to. */
export type Speaker = "me" | "them";

/** One spoken line of a Talk conversation, with its translation for the other side. */
export type DialogueTurn = {
  speaker: Speaker;
  /** What was said, in the speaker's language. */
  said: string;
  /** The same in the other side's language. */
  translation: string;
  /** Pronunciation of the line in the language being learned, to help the learner say or learn it. */
  pronunciation: string;
  /** Optional short tip for the learner (politeness, a misunderstanding), in their native language. */
  note: string;
};

/**
 * The built-in category of an encounter that is starred without a category of its own. Every
 * encounter with any category counts as starred; encounters without a category are uncategorized.
 */
export const favoritesCategory = "Favorites";
export const uncategorized = "Uncategorized";

/** One saved translation, as the screens show it. Built from a TranslateResult plus client-side fields. */
export type Encounter = {
  id: string;
  createdAt: number;
  title: string;
  situation: string;
  helpMode: Scenario;
  languages: LanguagePair;
  /** One page per photo, in the order taken; exactly one for typed text and conversations. */
  pages: EncounterPage[];
  /** Markdown: the practical help for the chosen prompt mode. */
  whatToDo: string;
  messages: Message[];
  /** History category; absent = uncategorized. */
  category?: string;
  /** Set for a spoken conversation from the Talk mode; its pages hold the transcript. */
  dialogue?: DialogueTurn[];
};

/** One Anki-style card of the Learn screen. */
export type Phrase = { id: string; target: string; meaning: string; pronunciation: string; context: string };

/** Why the AI suggested a lesson: a newly saved encounter, phrases to review, or the learner's stay. */
export const lessonSources = ["new", "review", "stay"] as const;
export type LessonSource = typeof lessonSources[number];

/** One phrase a lesson teaches, with a sentence from the situation that uses it. */
export type LessonPhrase = {
  target: string;
  meaning: string;
  pronunciation: string;
  /** A short sentence in the language being learned; absent in lessons made before examples existed. */
  example?: string;
  /** The example in the learner's native language. */
  exampleMeaning?: string;
};

/**
 * A lesson the AI prepared for the Learn screen: one real-life situation and the phrases for it.
 * Up to maxLessons wait in the deck; the learner starts one or removes it.
 */
export type Lesson = {
  id: string;
  createdAt: number;
  /** In the learner's native language; the key words are wrapped in *asterisks* for emphasis. */
  title: string;
  emoji: string;
  source: LessonSource;
  /** The encounter the lesson is built on; absent for a lesson about the learner's stay. */
  encounterId?: string;
  phrases: LessonPhrase[];
  /** False until the learner has seen it on the Learn screen; unseen lessons put a dot on the Learn tab. */
  seen: boolean;
};

/** The mini-games that can be played already; the others wait in the settings until they are built. */
export const playableGames = ["cards", "build", "match", "speed"] as const satisfies readonly MiniGame[];

export function isPlayableGame(value: unknown): value is MiniGame {
  return typeof value === "string" && (playableGames as readonly string[]).includes(value);
}

/**
 * One exercise of the "Build the phrase" mini-game: the meaning is shown and the learner taps the
 * pieces of the phrase in the right order. The right order comes with it, so the browser checks
 * the answer at once, without asking the AI again.
 */
export type BuildExercise = {
  /** The phrase being practised, in the language being learned. */
  phrase: string;
  /** True for a phrase of this lesson, false for an older phrase being reviewed. */
  isNew: boolean;
  /** What the learner has to build: the phrase in their native language. */
  meaning: string;
  /** The pieces of the phrase in the right order; joined together they give the phrase. */
  pieces: string[];
  /** One or two pieces that look plausible but do not belong to the phrase. */
  extras: string[];
  /** One short sentence in the native language: how the phrase is built, or a tip to remember it. */
  explanation: string;
};

/** What the helper of the warm-up can do; "question" is the learner's own question. */
export const tutorKinds = ["hint", "slow", "remember", "characters", "real", "breakdown", "example", "difference", "why", "question"] as const;
export type TutorKind = typeof tutorKinds[number];

/** The task on screen when the learner asks the helper: a flashcard, a phrase to build, a phrase to match, a card of the speed round, or a goal of the simulation. */
export type TutorTask = {
  game: MiniGame | "simulation";
  /** Simulation: what the learner must get done now (the phrase is then ""). */
  goal?: string;
  /** A document task: the whole document as text, each part with its id. */
  document?: string;
  /** The phrase being practised, in the language being learned. */
  phrase: string;
  meaning?: string;
  pronunciation?: string;
  /** Simulation: what the partner said last, and its meaning. */
  sentence?: string;
  translation?: string;
  options?: string[];
  /** Build: options are the pieces on screen, right is the phrase and chosen the learner's wrong order. Match and speed: chosen is the phrase whose meaning was wrongly taken for this one. */
  right?: string;
  chosen?: string;
  /** before: card not turned / sentence not answered / phrase not matched; after: turned, answered or matched right; wrong: answered or matched wrong. */
  stage: "before" | "after" | "wrong";
};

/** Why the learner removed a lesson. */
export const dismissReasons = ["known", "notNow", "notInterested"] as const;
export type DismissReason = typeof dismissReasons[number];

/** A lesson the learner removed, remembered so the AI does not suggest it again. */
export type DismissedLesson = { title: string; reason?: DismissReason; at: number };

/**
 * What made the app ask for lessons: the deck is empty for today (open), an encounter was just
 * saved (encounter: the AI may decide that it is not worth a lesson), or the learner asked (request).
 */
export const lessonTriggers = ["open", "encounter", "request", "plan"] as const;
export type LessonTrigger = typeof lessonTriggers[number];

export function isDismissReason(value: unknown): value is DismissReason {
  return typeof value === "string" && (dismissReasons as readonly string[]).includes(value);
}

export function isLessonTrigger(value: unknown): value is LessonTrigger {
  return typeof value === "string" && (lessonTriggers as readonly string[]).includes(value);
}

/** The title without the emphasis marks, e.g. for a toast. */
export function plainLessonTitle(title: string) {
  return title.replace(/\*/g, "");
}

// ---------------------------------------------------------------- limits

/** Shared with the UI so the textarea and the server agree. */
export const maxCustomPromptLength = 300;
/** Longest accepted photo, as a data URL (about 6 MB of JPEG). */
export const maxImageLength = 8_000_000;
/** How many photos one translation may contain. */
export const maxImages = 5;
/** Longest accepted spoken line. */
export const maxUtteranceLength = 1000;
/** How many earlier lines of a conversation are sent as context. */
export const maxDialogueContext = 12;
/** How many saved encounters are sent as learning material. */
export const maxHistoryEntries = 12;
/** How many cards one learn request may ask for. */
export const maxCards = 30;
/** How many lessons may wait in the deck of the Learn screen. */
export const maxLessons = 3;
/** How many removed lessons are remembered and sent to the AI. */
export const maxDismissed = 20;
/** How many exercises the "Build the phrase" mini-game has. */
export const buildLength = 5;
/** How many older phrases a warm-up brings back at most. */
export const maxReviewPhrases = 3;
/** How many earlier messages of the helper's conversation are sent as context. */
export const maxTutorContext = 8;

// ---------------------------------------------------------------- agent memory

/**
 * The agent's memory of one learner, in three parts (supabase tables activity, notebook,
 * memories). Activity is a queue of plain facts from the app, the notebook a short summary sent
 * with every AI request, and memories the things worth keeping, found again by meaning.
 */

/** Where in the app an activity row comes from. */
export const activityKinds = ["lesson", "warmup", "simulation", "translate", "talk", "tutor", "wish", "deck"] as const;
export type ActivityKind = (typeof activityKinds)[number];

/** One thing the learner did, as a short fact: "Build: 多少錢 wrong twice". */
export type Activity = {
  id: number;
  kind: ActivityKind;
  text: string;
  /** Milliseconds since 1970. */
  createdAt: number;
};

/** note: written by the agent; encounter: a saved translation; lesson: how a lesson went. */
export const memoryKinds = ["note", "encounter", "lesson"] as const;
export type MemoryKind = (typeof memoryKinds)[number];

export type Memory = {
  id: string;
  kind: MemoryKind;
  text: string;
  /** The text-embedding-3-small vector of `text`, compared on the server. */
  embedding: number[];
  /** The encounter this memory is about, if any. */
  sourceId?: string;
  /** Milliseconds since 1970. */
  createdAt: number;
};

export type NewMemory = Omit<Memory, "id" | "createdAt">;

/** The longest notebook and memory text; the database checks the same limits. */
export const notebookMaxLength = 2000;
/**
 * The most memories one learner keeps. Every AI request reads them all with their embeddings, so
 * past this the oldest translations go first (see pruneMemories in app/api/agent/recall.ts).
 */
export const maxMemories = 200;
export const memoryMaxLength = 500;
export const activityMaxLength = 500;

/**
 * The notebook is Markdown with up to three sections, each under a fixed heading: who the learner
 * is, what goes well and what keeps going wrong, and what to practise next. The headings stay in
 * English so the app can find the sections; the text is in the learner's native language.
 */
export const notebookSections = ["who", "skills", "plan"] as const;
export type NotebookSection = (typeof notebookSections)[number];
export type Notebook = Record<NotebookSection, string>;

const notebookHeadings: Record<NotebookSection, string> = { who: "## Who", skills: "## Skills", plan: "## Plan" };

export function parseNotebook(text: string): Notebook {
  const notebook: Notebook = { who: "", skills: "", plan: "" };
  let section: NotebookSection = "who";
  for (const line of text.split("\n")) {
    const heading = notebookSections.find((name) => line.trim() === notebookHeadings[name]);
    if (heading) section = heading;
    else notebook[section] += `${line}\n`;
  }
  notebookSections.forEach((name) => (notebook[name] = notebook[name].trim()));
  return notebook;
}

export function formatNotebook(notebook: Notebook): string {
  return notebookSections
    .filter((name) => notebook[name].trim())
    .map((name) => `${notebookHeadings[name]}\n${notebook[name].trim()}`)
    .join("\n\n");
}

// ---------------------------------------------------------------- agent

/**
 * What starts an agent run: a finished lesson, a new translation, the first app open of the day
 * or a lesson wish typed under +. `text` says what happened, in a few words.
 */
export const agentTriggerKinds = ["lessonDone", "encounter", "daily", "wish"] as const;
export type AgentTriggerKind = (typeof agentTriggerKinds)[number];
export type AgentTrigger = { kind: AgentTriggerKind; text: string; encounterId?: string };

/** A lesson the agent wants; the "lessons" action then writes it. */
export type LessonPlan = { topic: string; focus: string; encounterId?: string };

/** One tool call of a run, for the developer trace. */
export type AgentStep = { tool: string; args: Record<string, unknown>; result: string; error?: boolean };

/** `POST /api/agent` body. `today` is the learner's local date (YYYY-MM-DD), for the daily run. */
export type AgentRequest = { trigger: AgentTrigger; profile: Profile; lessonSlots: number; today: string };

/** The reply of `POST /api/agent`; the trace only in development. skipped: the daily run was done already, or moderation stopped a new translation. */
export type AgentResponse = Omit<AgentResult, "trace"> & { trace?: AgentStep[]; skipped?: boolean };

/** How many agent runs one learner may start per day. */
export const maxAgentRunsPerDay = 20;
/** The longest trigger text. */
export const maxAgentTriggerLength = 1500;

export type AgentResult = {
  /** One sentence for developers: what the run did. */
  summary: string;
  lessons: LessonPlan[];
  trace: AgentStep[];
  /** false when the run stopped on an error before finish. */
  finished: boolean;
};

// ---------------------------------------------------------------- request: browser → server

/**
 * `POST /api/companion` body. The union is discriminated by `action`, which is what the route
 * switches on.
 */
export type CompanionRequest = TranslateRequest | FollowUpRequest | LearnRequest | InterpretRequest | LessonsRequest | WarmupRequest | TutorRequest | SimulationRequest | PronunciationRequest | SpeakRequest;

/** A line read aloud with a natural voice (Conversate); the answer is MP3 audio, not JSON. */
export type SpeakRequest = { action: "speak"; text: string; language: string };

/** How a spoken try went: right, understandable with a slip, or not the line. */
export const pronunciationGrades = ["good", "almost", "wrong"] as const;
export type PronunciationGrade = (typeof pronunciationGrades)[number];

/** The longest recording the route takes, as base64 WAV: about 20 seconds. */
export const maxAudioLength = 900000;

/** The learner said a line aloud; the AI listens to the recording and says how it went. */
export type PronunciationRequest = {
  action: "pronunciation";
  /** The recording: a WAV file as base64, made in the browser (app/speech.ts). */
  audio: string;
  /** The line the learner tried to say, with its pronunciation. */
  line: { text: string; pronunciation: string };
  /** The language of the line. */
  language: string;
  profile: Profile;
};

/** What the model gets as text, after the recording. */
export type PronunciationModelInput = {
  learner?: LearnerInput;
  /** What the app remembers about the learner; absent while it knows nothing. */
  memory?: MemoryInput;
  language: string;
  target: { text: string; pronunciation: string };
};

/** heard: what the AI really heard (in the pronunciation writing); feedback: in the learner's native language. */
export type PronunciationResult = { heard: string; grade: PronunciationGrade; feedback: string };

export type TranslateRequest = {
  action: "translate";
  /**
   * Exactly one of the two is set: the typed text, or the photos (in order) as storage paths in
   * the user's folder of the "photos" bucket. The browser uploads them first, so the request stays
   * small; the route reads them from storage.
   */
  input: { text?: string; images?: string[] };
  /** How the AI should help, and the learner's own instruction for the "Custom prompt" mode. */
  help: { mode: Scenario; instruction?: string };
  languages: LanguagePair;
  profile: Profile;
  /** Local date and time, so the AI can consider the time of day. */
  context?: { localTime?: string };
};

export type FollowUpRequest = {
  action: "followUp";
  question: string;
  /** A photo attached to the question, as a storage path in the user's folder of the "photos" bucket. */
  image?: string;
  /** The encounter without photo previews, which the model does not need. */
  encounter: Pick<Encounter, "languages" | "title" | "situation" | "whatToDo" | "messages"> & { pages: Pick<EncounterPage, "original" | "translation">[] };
  profile: Profile;
};

/** One spoken line of the Talk mode, to be translated for the other side. */
export type InterpretRequest = {
  action: "interpret";
  speaker: Speaker;
  utterance: string;
  /** mine = the learner's language, theirs = the language of the person they talk to. */
  languages: { mine: string; theirs: string };
  /** The conversation so far, oldest first. */
  conversation: Pick<DialogueTurn, "speaker" | "said" | "translation">[];
  profile: Profile;
};

export type LearnRequest = {
  action: "learn";
  /** How many new cards to create; cardBatchSize by default. */
  count: number;
  /** The cards the learner already has, so the new batch extends the deck instead of repeating it. */
  learned: LearnedCard[];
  /** Past translations, newest first, as the material the cards are drawn from. */
  history: HistoryEntry[];
  profile: Profile;
};

/** Asks the AI for new lessons for the deck of the Learn screen. */
export type LessonsRequest = {
  action: "lessons";
  trigger: LessonTrigger;
  /** How many lessons fit into the deck now (1 to maxLessons). */
  max: number;
  /** What the learner wants to practise, typed on the Learn screen; only with the request trigger. */
  wish?: string;
  /** The encounter that was just saved; only with the encounter trigger. */
  newEncounterId?: string;
  /** The lessons the agent planned, one lesson each; only with the plan trigger. */
  plans?: LessonPlan[];
  /** The lessons already waiting in the deck, so the new ones do not repeat them. */
  waiting: { title: string; source: LessonSource; phrases: string[] }[];
  /** The lessons the learner removed, newest first. */
  dismissed: DismissedLesson[];
  learned: LearnedCard[];
  history: HistoryEntry[];
  profile: Profile;
  context?: { localTime?: string };
};

/**
 * Asks the AI to prepare the warm-up of a lesson: the older phrases to review, and the exercises
 * of "Build the phrase" when it is played. The games themselves are drawn at random in the browser.
 */
export type WarmupRequest = {
  action: "warmup";
  lesson: { title: string; phrases: LessonPhrase[] };
  /** The learner's older phrases, from which a few are reviewed. */
  learned: LearnedCard[];
  /** The games that are on, in random order; the first `count` playable ones are played. */
  games: MiniGame[];
  /** How many games the warm-up plays. */
  count: number;
  profile: Profile;
};

/** Asks for the guided roleplay of a lesson, played after its warm-up. */
export type SimulationRequest = {
  action: "simulation";
  lesson: { title: string; phrases: LessonPhrase[] };
  /** Always this kind; without it the AI chooses from the lesson's topic. */
  kind?: SimulationKind;
  profile: Profile;
};

/** Asks the helper of the warm-up about the task on screen: one of its actions, or the learner's own question. */
export type TutorRequest = {
  action: "tutor";
  kind: TutorKind;
  /** The learner's own question; only with the kind "question". */
  question?: string;
  lessonTitle: string;
  task: TutorTask;
  /** The helper's conversation about this task so far, oldest first. */
  conversation: { role: Message["role"]; text: string }[];
  profile: Profile;
};

/** A card the learner already has, with what it means and how it is going. */
export type LearnedCard = {
  target: string;
  meaning?: string;
  context?: string;
  status?: CardStatus;
};

/**
 * A saved translation as learning material. `original` is the text in the language the learner
 * is learning and `translation` is the same text in their native language, so both are needed to
 * pick vocabulary out of it.
 */
export type HistoryEntry = {
  /** The encounter's id, so a lesson can name the encounter it is built on. */
  id?: string;
  /** ISO timestamp, newest first. */
  savedAt: string;
  title?: string;
  situation?: string;
  original?: string;
  translation?: string;
  /** What the learner asked about this encounter. */
  questions?: string[];
};

// ---------------------------------------------------------------- input: server → model

/** The profile as the model sees it: every field of Profile, with blank values left out. */
export type LearnerInput = Partial<Record<keyof Profile, string>>;

/**
 * What the app remembers about the learner, sent with every AI request: the agent's notebook and
 * the memories that fit the request best (app/api/agent/context.ts).
 */
export type MemoryInput = { notebook: string; memories: string[] };

export type TranslateModelInput = {
  /** from = the language of the text, to = the language of the translation. */
  languagePair: LanguagePair;
  helpMode: Scenario;
  /** The learner's own instruction; only for the "Custom prompt" mode. */
  customInstruction?: string;
  /** The text to translate. Absent when photos are attached instead. */
  text?: string;
  /** How many photos are attached, in order. Absent for typed text. */
  photoCount?: number;
  learner?: LearnerInput;
  /** What the app remembers about the learner; absent while it knows nothing. */
  memory?: MemoryInput;
  context?: { localTime?: string };
};

/** Input of the summary request that follows the per-photo translations of several photos. */
export type SummaryModelInput = {
  helpMode: Scenario;
  customInstruction?: string;
  photos: { original: string; translation: string; title: string; situation: string; whatToDo: string }[];
  learner?: LearnerInput;
  context?: { localTime?: string };
};

export type FollowUpModelInput = {
  learner?: LearnerInput;
  /** What the app remembers about the learner; absent while it knows nothing. */
  memory?: MemoryInput;
  encounter: {
    /** The language pair of the translation being discussed, so phrases match it. */
    languages: LanguagePair;
    title?: string;
    situation?: string;
    pages: { original: string; translation: string }[];
    whatToDo: string;
  };
  /** The questions and answers of this encounter so far. */
  conversation: { role: Message["role"]; text: string }[];
  question: string;
  /** True when a photo is attached to the question. */
  photoAttached?: boolean;
};

export type InterpretModelInput = {
  learner?: LearnerInput;
  /** What the app remembers about the learner; absent while it knows nothing. */
  memory?: MemoryInput;
  speaker: Speaker;
  /** The language of the utterance, and the language to translate it into. */
  spokenIn: string;
  translateInto: string;
  /** The language the learner is learning, which pronunciation is given for. */
  learning: string;
  conversation: Pick<DialogueTurn, "speaker" | "said" | "translation">[];
  utterance: string;
};

export type LearnModelInput = {
  learner?: LearnerInput;
  /** What the app remembers about the learner; absent while it knows nothing. */
  memory?: MemoryInput;
  count: number;
  alreadyLearned: LearnedCard[];
  encounters: HistoryEntry[];
};

export type LessonsModelInput = {
  learner?: LearnerInput;
  /** What the app remembers about the learner; absent while it knows nothing. */
  memory?: MemoryInput;
  trigger: LessonTrigger;
  /** The fewest and the most lessons to return. */
  minLessons: number;
  maxLessons: number;
  wish?: string;
  newEncounterId?: string;
  plans?: LessonPlan[];
  waitingLessons: LessonsRequest["waiting"];
  dismissedLessons: { title: string; reason?: DismissReason; dismissedAt: string }[];
  alreadyLearned: LearnedCard[];
  encounters: HistoryEntry[];
  context?: { localTime?: string };
};

export type SimulationModelInput = {
  learner?: LearnerInput;
  /** What the app remembers about the learner; absent while it knows nothing. */
  memory?: MemoryInput;
  lesson: SimulationRequest["lesson"];
  /** The kind to write, or "choose" to pick it from the lesson. */
  kind: SimulationKind | "choose";
  /** How many goals a conversation has. */
  steps: number;
  /** How many tasks a document has. */
  documentTasks: number;
};

export type WarmupModelInput = {
  learner?: LearnerInput;
  /** What the app remembers about the learner; absent while it knows nothing. */
  memory?: MemoryInput;
  lesson: WarmupRequest["lesson"];
  reviewPhrases: LearnedCard[];
  /** The games of this warm-up, each with what it does. */
  games: { id: MiniGame; what: string }[];
  maxReviewPhrases: number;
  buildCount: number;
};

export type TutorModelInput = {
  learner?: LearnerInput;
  /** What the app remembers about the learner; absent while it knows nothing. */
  memory?: MemoryInput;
  kind: TutorKind;
  question?: string;
  lessonTitle: string;
  task: TutorTask;
  conversation: TutorRequest["conversation"];
};

// ---------------------------------------------------------------- output: model → server

export type TranslationResult = {
  title: string;
  situation: string;
  pages: Pick<EncounterPage, "original" | "translation" | "layout" | "pieces">[];
  whatToDo: string;
};

/**
 * The translate action answers as a stream of JSON lines (application/x-ndjson): the head of each
 * photo as soon as it is known, every piece the moment it is written, and at the end the whole
 * result, which replaces everything shown before. An error can come at any point.
 */
export type TranslateStreamEvent =
  | { type: "head"; page: number; title: string; situation: string; layout: string }
  | { type: "piece"; page: number; piece: TextPiece }
  | { type: "done"; result: TranslationResult }
  | { type: "error"; error: string };

/** The followUp action answers as a stream of JSON lines too: the answer text bit by bit. */
export type AnswerStreamEvent = { type: "delta"; text: string } | { type: "done" } | { type: "error"; error: string };

/** What the model returns for one photo (or the typed text); the server turns it into a TranslationResult page. */
export type ScenePart = { title: string; situation: string; layout: string; pieces: TextPiece[]; whatToDo: string };

export type SummaryResult = { title: string; situation: string; whatToDo: string };

export type InterpretResult = { translation: string; pronunciation: string; note: string; title: string };

export type FollowUpResult = { answer: string };

export type CardResult = { target: string; meaning: string; pronunciation: string; context: string };

export type LearnResult = { cards: CardResult[] };

/** One lesson as the model returns it; encounterId is "" for a lesson about the learner's stay. */
export type LessonResult = Pick<Lesson, "title" | "emoji" | "source" | "phrases"> & { encounterId: string };

export type LessonsResult = { lessons: LessonResult[] };

/** The plan of a warm-up. */
// ---------------------------------------------------------------- simulation

/** How many small goals a simulation has, one after another. */
export const simulationSteps = 3;

/** A line in the language being learned, with its pronunciation and its meaning in the native language. */
export type SpokenLine = { text: string; pronunciation: string; translation: string };

/** An answer the learner can pick: the right one reaches the goal; for a wrong one, why says what it says instead. */
export type SimulationOption = SpokenLine & { right: boolean; why: string };

/** One small goal of the simulation: what to get done, the answers to pick from, and the partner's reply to the right one. */
export type SimulationStep = { goal: string; options: SimulationOption[]; reply: SpokenLine };

/** How many tasks a document simulation has. */
export const documentTaskCount = 5;

/** How a document looks: a menu or price list, a notice (lines of information), or the panel of a machine. */
export const documentStyles = ["menu", "notice", "panel"] as const;
export type DocumentStyle = typeof documentStyles[number];

/** Something printed, in the language being learned, with its pronunciation and meaning. */
export type DocumentText = { text: string; pronunciation: string; meaning: string };

/** One part of a document that can be tapped: a line of a menu or notice, a button of a panel. price 0 = none. */
export type DocumentItem = DocumentText & { id: string; price: number };

export type DocumentSection = { id: string; heading: DocumentText; items: DocumentItem[] };

/** A document the learner reads (or operates), built as parts that can be tapped and checked. */
export type SimulationDocument = { style: DocumentStyle; title: DocumentText; sections: DocumentSection[] };

/**
 * find: tap the part asked for. read: pick the answer. check: yes or no, then tap where it shows.
 * decide: tap several items, either one from each section of pickFrom within budget, or exactly targets.
 */
export const documentTaskKinds = ["find", "read", "check", "decide"] as const;
export type DocumentTaskKind = typeof documentTaskKinds[number];

export type DocumentTask = {
  kind: DocumentTaskKind;
  /** The task, in the native language. */
  prompt: string;
  /** Ids of the items or sections that answer it (find, check, and decide without pickFrom). */
  targets: string[];
  /** read: the answers to pick from. */
  options: string[];
  /** read: the index of the right option; check: 0 = yes, 1 = no. */
  answer: number;
  /** decide on a menu: the money the learner has (0 = no limit) and the sections to take one item from each. */
  budget: number;
  pickFrom: string[];
  /** One sentence explaining the right answer, in the native language. */
  why: string;
};

/**
 * A simulation of the lesson's situation, written by the AI before it starts. A conversation: one
 * line about where the learner is, the other person, maybe their first line, and the goals in
 * order. A document: the line about where they are, the document and its tasks from easy to hard.
 */
export type SimulationResult = {
  kind: SimulationKind;
  scene: string;
  partner: { name: string; role: string };
  /** The partner's first line, when they naturally speak first (a seller's greeting). */
  opening?: SpokenLine;
  steps: SimulationStep[];
  document?: SimulationDocument;
  tasks: DocumentTask[];
};

/** What the AI prepares for a warm-up. */
export type WarmupExercises = {
  /** The targets of the older phrases to bring back. */
  review: string[];
  /** The exercises of "Build the phrase"; empty when it is not played. */
  builds: BuildExercise[];
};

/** The warm-up as the browser gets it: the games in the order they are played, and what the AI prepared. */
export type WarmupResult = WarmupExercises & { games: MiniGame[] };

// ---------------------------------------------------------------- JSON schemas (OpenAI strict mode)

export const translationJsonSchema = {
  type: "object",
  additionalProperties: false,
  properties: {
    title: { type: "string" },
    situation: { type: "string" },
    layout: { type: "string" },
    pieces: {
      type: "array",
      items: {
        type: "object",
        additionalProperties: false,
        properties: {
          role: { type: "string" },
          original: { type: "string" },
          translation: { type: "string" },
          value: { type: "string" },
          group: { type: "integer" },
          align: { type: "string", enum: pieceAligns }
        },
        required: ["role", "original", "translation", "value", "group", "align"]
      }
    },
    whatToDo: { type: "string" }
  },
  required: ["title", "situation", "layout", "pieces", "whatToDo"]
} as const;

export const summaryJsonSchema = {
  type: "object",
  additionalProperties: false,
  properties: {
    title: { type: "string" },
    situation: { type: "string" },
    whatToDo: { type: "string" }
  },
  required: ["title", "situation", "whatToDo"]
} as const;

export const interpretJsonSchema = {
  type: "object",
  additionalProperties: false,
  properties: {
    translation: { type: "string" },
    pronunciation: { type: "string" },
    note: { type: "string" },
    title: { type: "string" }
  },
  required: ["translation", "pronunciation", "note", "title"]
} as const;

export const followUpJsonSchema = {
  type: "object",
  additionalProperties: false,
  properties: { answer: { type: "string" } },
  required: ["answer"]
} as const;

export const learnJsonSchema = {
  type: "object",
  additionalProperties: false,
  properties: {
    cards: {
      type: "array",
      items: {
        type: "object",
        additionalProperties: false,
        properties: {
          target: { type: "string" },
          meaning: { type: "string" },
          pronunciation: { type: "string" },
          context: { type: "string" }
        },
        required: ["target", "meaning", "pronunciation", "context"]
      }
    }
  },
  required: ["cards"]
} as const;

export const lessonsJsonSchema = {
  type: "object",
  additionalProperties: false,
  properties: {
    lessons: {
      type: "array",
      items: {
        type: "object",
        additionalProperties: false,
        properties: {
          title: { type: "string" },
          emoji: { type: "string" },
          source: { type: "string", enum: [...lessonSources] },
          encounterId: { type: "string" },
          phrases: {
            type: "array",
            items: {
              type: "object",
              additionalProperties: false,
              properties: {
                target: { type: "string" },
                meaning: { type: "string" },
                pronunciation: { type: "string" },
                example: { type: "string" },
                exampleMeaning: { type: "string" }
              },
              required: ["target", "meaning", "pronunciation", "example", "exampleMeaning"]
            }
          }
        },
        required: ["title", "emoji", "source", "encounterId", "phrases"]
      }
    }
  },
  required: ["lessons"]
} as const;

export const warmupJsonSchema = {
  type: "object",
  additionalProperties: false,
  properties: {
    review: { type: "array", items: { type: "string" } },
    builds: {
      type: "array",
      items: {
        type: "object",
        additionalProperties: false,
        properties: {
          phrase: { type: "string" },
          isNew: { type: "boolean" },
          meaning: { type: "string" },
          pieces: { type: "array", items: { type: "string" } },
          extras: { type: "array", items: { type: "string" } },
          explanation: { type: "string" }
        },
        required: ["phrase", "isNew", "meaning", "pieces", "extras", "explanation"]
      }
    }
  },
  required: ["review", "builds"]
} as const;

const spokenLineSchema = {
  type: "object",
  additionalProperties: false,
  properties: { text: { type: "string" }, pronunciation: { type: "string" }, translation: { type: "string" } },
  required: ["text", "pronunciation", "translation"]
} as const;

const documentTextSchema = {
  type: "object",
  additionalProperties: false,
  properties: { text: { type: "string" }, pronunciation: { type: "string" }, meaning: { type: "string" } },
  required: ["text", "pronunciation", "meaning"]
} as const;

export const simulationJsonSchema = {
  type: "object",
  additionalProperties: false,
  properties: {
    kind: { type: "string", enum: [...simulationKinds] },
    scene: { type: "string" },
    partner: {
      type: "object",
      additionalProperties: false,
      properties: { name: { type: "string" }, role: { type: "string" } },
      required: ["name", "role"]
    },
    opening: spokenLineSchema,
    steps: {
      type: "array",
      items: {
        type: "object",
        additionalProperties: false,
        properties: {
          goal: { type: "string" },
          options: {
            type: "array",
            items: {
              type: "object",
              additionalProperties: false,
              properties: {
                text: { type: "string" },
                pronunciation: { type: "string" },
                translation: { type: "string" },
                right: { type: "boolean" },
                why: { type: "string" }
              },
              required: ["text", "pronunciation", "translation", "right", "why"]
            }
          },
          reply: spokenLineSchema
        },
        required: ["goal", "options", "reply"]
      }
    },
    document: {
      type: "object",
      additionalProperties: false,
      properties: {
        style: { type: "string", enum: [...documentStyles] },
        title: documentTextSchema,
        sections: {
          type: "array",
          items: {
            type: "object",
            additionalProperties: false,
            properties: {
              id: { type: "string" },
              heading: documentTextSchema,
              items: {
                type: "array",
                items: {
                  type: "object",
                  additionalProperties: false,
                  properties: {
                    id: { type: "string" },
                    text: { type: "string" },
                    pronunciation: { type: "string" },
                    meaning: { type: "string" },
                    price: { type: "number" }
                  },
                  required: ["id", "text", "pronunciation", "meaning", "price"]
                }
              }
            },
            required: ["id", "heading", "items"]
          }
        }
      },
      required: ["style", "title", "sections"]
    },
    tasks: {
      type: "array",
      items: {
        type: "object",
        additionalProperties: false,
        properties: {
          kind: { type: "string", enum: [...documentTaskKinds] },
          prompt: { type: "string" },
          targets: { type: "array", items: { type: "string" } },
          options: { type: "array", items: { type: "string" } },
          answer: { type: "integer" },
          budget: { type: "number" },
          pickFrom: { type: "array", items: { type: "string" } },
          why: { type: "string" }
        },
        required: ["kind", "prompt", "targets", "options", "answer", "budget", "pickFrom", "why"]
      }
    }
  },
  required: ["kind", "scene", "partner", "opening", "steps", "document", "tasks"]
} as const;

// ---------------------------------------------------------------- runtime validation of output

// The model is asked for a schema, but nothing guarantees it follows one. These parsers turn the
// parsed JSON into the typed result, or fail with an error the route returns instead of letting
// `undefined` reach the screens.

function asRecord(value: unknown, label: string): Record<string, unknown> {
  if (typeof value !== "object" || value === null || Array.isArray(value)) {
    throw new Error(`The AI response is not a JSON object (${label}).`);
  }
  return value as Record<string, unknown>;
}

function asText(source: Record<string, unknown>, key: string): string {
  const value = source[key];
  if (typeof value !== "string") throw new Error(`The AI response is missing the text "${key}".`);
  return value;
}

/** One piece of a translation as the model wrote it; null when it has no text at all. */
export function parsePiece(item: unknown): TextPiece | null {
  const piece = asRecord(item, "piece");
  const align = (pieceAligns as readonly unknown[]).includes(piece.align) ? piece.align as PieceAlign : "start";
  const parsed: TextPiece = {
    role: asText(piece, "role").trim().toLowerCase() || "text",
    original: asText(piece, "original"),
    translation: asText(piece, "translation"),
    value: asText(piece, "value"),
    group: typeof piece.group === "number" ? piece.group : 0,
    align
  };
  return parsed.original.trim() || parsed.translation.trim() || parsed.value.trim() ? parsed : null;
}

export function parseScenePart(value: unknown): ScenePart {
  const source = asRecord(value, "translation");
  if (!Array.isArray(source.pieces)) throw new Error("The AI response is missing the translated text.");
  const pieces = source.pieces.map(parsePiece).filter((piece): piece is TextPiece => piece !== null);
  return { title: asText(source, "title"), situation: asText(source, "situation"), layout: asText(source, "layout"), pieces, whatToDo: asText(source, "whatToDo") };
}

export function parseSummaryResult(value: unknown): SummaryResult {
  const source = asRecord(value, "summary");
  return { title: asText(source, "title"), situation: asText(source, "situation"), whatToDo: asText(source, "whatToDo") };
}

export function parseInterpretResult(value: unknown): InterpretResult {
  const source = asRecord(value, "interpretation");
  return {
    translation: asText(source, "translation"),
    pronunciation: asText(source, "pronunciation"),
    note: asText(source, "note"),
    title: asText(source, "title")
  };
}

export function parsePronunciationResult(value: unknown): PronunciationResult {
  const source = asRecord(value, "pronunciation");
  const grade = source.grade;
  if (!(pronunciationGrades as readonly unknown[]).includes(grade)) throw new Error('The AI response has no valid "grade".');
  return { heard: typeof source.heard === "string" ? source.heard.trim() : "", grade: grade as PronunciationGrade, feedback: asText(source, "feedback") };
}

export function parseFollowUpResult(value: unknown): FollowUpResult {
  const source = asRecord(value, "follow-up");
  return { answer: asText(source, "answer") };
}

export function parseLearnResult(value: unknown): LearnResult {
  const source = asRecord(value, "flashcards");
  const cards = source.cards;
  if (!Array.isArray(cards)) throw new Error("The AI response is missing the card list.");
  return {
    cards: cards.map((item) => {
      const card = asRecord(item, "card");
      return {
        target: asText(card, "target"),
        meaning: asText(card, "meaning"),
        pronunciation: asText(card, "pronunciation"),
        context: asText(card, "context")
      };
    })
  };
}

export function parseLessonsResult(value: unknown): LessonsResult {
  const source = asRecord(value, "lessons");
  const lessons = source.lessons;
  if (!Array.isArray(lessons)) throw new Error("The AI response is missing the lesson list.");
  return {
    lessons: lessons.map((item) => {
      const lesson = asRecord(item, "lesson");
      const phrases = lesson.phrases;
      if (!Array.isArray(phrases)) throw new Error("The AI response is missing the phrases of a lesson.");
      const kind = asText(lesson, "source");
      return {
        title: asText(lesson, "title"),
        emoji: asText(lesson, "emoji"),
        source: (lessonSources as readonly string[]).includes(kind) ? kind as LessonSource : "new",
        encounterId: asText(lesson, "encounterId"),
        phrases: phrases.map((entry) => {
          const phrase = asRecord(entry, "phrase");
          // The example is a nice-to-have: a phrase without one is still a phrase.
          const example = typeof phrase.example === "string" ? phrase.example.trim() : "";
          const exampleMeaning = typeof phrase.exampleMeaning === "string" ? phrase.exampleMeaning.trim() : "";
          return {
            target: asText(phrase, "target"),
            meaning: asText(phrase, "meaning"),
            pronunciation: asText(phrase, "pronunciation"),
            ...(example ? { example, exampleMeaning } : {})
          };
        })
      };
    })
  };
}

export function parseWarmupResult(value: unknown): WarmupExercises {
  const source = asRecord(value, "warm-up");
  const { review, builds } = source;
  if (!Array.isArray(review) || !Array.isArray(builds)) throw new Error("The AI response is missing the plan of the warm-up.");
  return {
    review: review.map((target) => String(target)),
    builds: builds.map((item) => {
      const build = asRecord(item, "build exercise");
      const { pieces, extras } = build;
      if (!Array.isArray(pieces) || !Array.isArray(extras)) throw new Error("The AI response is missing the pieces of an exercise.");
      return {
        phrase: asText(build, "phrase"),
        isNew: build.isNew === true,
        meaning: asText(build, "meaning"),
        pieces: pieces.map((piece) => String(piece)),
        extras: extras.map((piece) => String(piece)),
        explanation: asText(build, "explanation")
      };
    })
  };
}

function parseSpokenLine(value: unknown, label: string): SpokenLine {
  const line = asRecord(value, label);
  return { text: asText(line, "text").trim(), pronunciation: asText(line, "pronunciation").trim(), translation: asText(line, "translation").trim() };
}

function parseDocumentText(value: unknown, label: string): DocumentText {
  const text = asRecord(value, label);
  return { text: asText(text, "text").trim(), pronunciation: asText(text, "pronunciation").trim(), meaning: asText(text, "meaning").trim() };
}

function parseDocument(value: unknown): SimulationDocument {
  const document = asRecord(value, "document");
  const sections = Array.isArray(document.sections) ? document.sections : [];
  return {
    style: (documentStyles as readonly string[]).includes(String(document.style)) ? document.style as DocumentStyle : "notice",
    title: parseDocumentText(document.title, "document title"),
    sections: sections.map((item) => {
      const section = asRecord(item, "section");
      const items = Array.isArray(section.items) ? section.items : [];
      return {
        id: asText(section, "id").trim(),
        heading: parseDocumentText(section.heading, "section heading"),
        items: items.map((entry) => {
          const part = asRecord(entry, "document item");
          const price = Number(part.price);
          return { ...parseDocumentText(part, "document item"), id: asText(part, "id").trim(), price: Number.isFinite(price) && price > 0 ? price : 0 };
        })
      };
    })
  };
}

function parseDocumentTask(value: unknown): DocumentTask {
  const task = asRecord(value, "task");
  const texts = (key: string) => (Array.isArray(task[key]) ? (task[key] as unknown[]).map((item) => String(item).trim()).filter(Boolean) : []);
  const number = (key: string) => (Number.isFinite(Number(task[key])) ? Number(task[key]) : 0);
  return {
    kind: (documentTaskKinds as readonly string[]).includes(String(task.kind)) ? task.kind as DocumentTaskKind : "find",
    prompt: asText(task, "prompt").trim(),
    targets: texts("targets"),
    options: texts("options"),
    answer: number("answer"),
    budget: Math.max(0, number("budget")),
    pickFrom: texts("pickFrom"),
    why: typeof task.why === "string" ? task.why.trim() : ""
  };
}

export function parseSimulationResult(value: unknown): SimulationResult {
  const source = asRecord(value, "simulation");
  const partner = asRecord(source.partner, "partner");
  const steps = source.steps;
  if (!Array.isArray(steps)) throw new Error("The AI response is missing the steps of the simulation.");
  const opening = source.opening ? parseSpokenLine(source.opening, "opening") : undefined;
  const kind: SimulationKind = source.kind === "document" ? "document" : "conversation";
  return {
    kind,
    document: kind === "document" ? parseDocument(source.document) : undefined,
    tasks: kind === "document" && Array.isArray(source.tasks) ? source.tasks.map(parseDocumentTask) : [],
    scene: asText(source, "scene").trim(),
    partner: { name: asText(partner, "name").trim(), role: asText(partner, "role").trim() },
    opening: opening?.text ? opening : undefined,
    steps: steps.map((item) => {
      const step = asRecord(item, "step");
      const options = step.options;
      if (!Array.isArray(options)) throw new Error("The AI response is missing the answers of a step.");
      return {
        goal: asText(step, "goal").trim(),
        options: options.map((option) => {
          const answer = asRecord(option, "answer");
          return { ...parseSpokenLine(answer, "answer"), right: answer.right === true, why: typeof answer.why === "string" ? answer.why.trim() : "" };
        }),
        reply: parseSpokenLine(step.reply, "reply")
      };
    })
  };
}

// ---------------------------------------------------------------- helpers

/** All pages of an encounter as one text, for the model (learning material, follow-up context). */
export function joinPages(pages: Pick<EncounterPage, "original" | "translation">[], side: "original" | "translation") {
  return pages.map((page) => page[side]).join("\n\n---\n\n");
}

/** The learner's native language, falling back to English. */
export function nativeLanguageOf(profile?: Profile): string {
  return profile?.native.trim() || "English";
}

/**
 * The language a phrase the learner should say must be in. That is the language they are learning:
 * usually the language of the text, but the translation side when they translate *into* the
 * language they are learning.
 */
// Languages of app/places.ts written in Latin letters: the learner can read their phrases as they
// are, so they come without a pronunciation. Every other language (Chinese, Japanese, Thai, Russian…)
// gets one, and so does a language not in this list.
const latinLanguages = ["Czech", "Danish", "Dutch", "English", "Filipino", "Finnish", "French", "German", "Hungarian", "Indonesian", "Italian", "Malay", "Norwegian", "Polish", "Portuguese", "Romanian", "Slovak", "Spanish", "Swedish", "Turkish", "Vietnamese"];

/** Whether phrases of this language are shown with a pronunciation (not for Latin letters). */
export function needsPronunciation(language: string) {
  return !latinLanguages.includes(language.trim());
}

export function learningLanguageOf(profile?: Profile, languages?: LanguagePair): string {
  const from = languages?.from?.trim();
  const to = languages?.to?.trim();
  const learning = profile?.learning.trim();
  if (learning && to === learning) return to;
  if (from && from !== detectLanguage) return from;
  return learning || "the target language";
}

/**
 * The complete profile for the model: every field, trimmed, with the blank ones left out.
 * Nothing is renamed or filtered by hand, so adding a field to Profile is enough to send it.
 */
export function learnerForModel(profile?: Profile): LearnerInput | undefined {
  if (!profile) return undefined;
  const cleaned: LearnerInput = {};
  for (const [key, value] of Object.entries(profile) as [keyof Profile, unknown][]) {
    const text = typeof value === "string" ? value.trim() : "";
    if (text) cleaned[key] = text;
  }
  return cleaned;
}

/** The practice settings of the profile, with the defaults for anything missing or unknown. */
export function practiceOf(profile?: Profile): PracticeSettings {
  const saved = profile?.practice;
  // "gap" (Fill the gap) was replaced by "build" (Build the phrase): a saved "gap" turns it on.
  const games = (Array.isArray(saved?.games) ? saved.games as string[] : [])
    .map((game) => (game === "gap" ? "build" : game))
    .filter((game): game is MiniGame => (miniGames as readonly string[]).includes(game));
  return {
    games: games.length > 0 ? miniGames.filter((game) => games.includes(game)) : [...defaultPractice.games],
    warmupGames: typeof saved?.warmupGames === "number" ? Math.min(miniGames.length, Math.max(0, Math.round(saved.warmupGames))) : defaultPractice.warmupGames
  };
}

/** How many new cards My phrases asks for at a time. */
export const cardBatchSize = 10;
