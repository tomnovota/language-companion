# API calls

All AI calls of the app go to `POST /api/companion`. The field `action` says which call it is.
The agent, which keeps the app's memory of the learner, has its own endpoint `POST /api/agent`.
All shapes are defined in `app/contract.ts`. Parts used by several calls (profile, memory,
learned card, history entry, lesson phrase) are described once at the end, in **Shared parts**.

Every AI action gets the learner's **memory** (the agent's notebook and the memories that fit the
request, see Memory) as `memory` in its input. Text the learner writes in their own words (a
lesson wish, a question to the helper, a question about a translation) is first checked by the
Moderation API; a serious problem (threats, violence, self-harm) is refused with status 400.

Most actions answer with one JSON object. `translate` and `followUp` **stream** their answer as
JSON lines (`application/x-ndjson`), so the screen fills while the model writes; errors found before
the stream starts (sign-in, daily limit, a bad request) still come as one JSON object with an HTTP
error status. Every model call goes through `app/api/openai.ts`, which picks the model per task
(`AI_MODEL_<TASK>` overrides it) and logs `[ai] {"task","model","in","cached","out","s"}` per call.

| Model | Used for |
|---|---|
| `gpt-5.4-mini` | translate, summary, followUp, learn, lessons, warmup, simulation, the agent |
| `gpt-5.4-nano` | interpret, tutor (short answers the user waits for) |
| `gpt-audio-1.5` | pronunciation |
| `gpt-4o-mini-tts` | speak |
| `text-embedding-3-small`, `omni-moderation-latest` | memory search, moderation |

The GPT-5.4 models run without reasoning (their default), and take no temperature. If OpenAI
refuses to stream a model because the organization is not verified, the answer comes in one piece.

| Part of the app | Call | What it does |
|---|---|---|
| Learn | `lessons` | prepares new lessons for the deck |
| Learn | `warmup` | prepares the mini-games of a lesson |
| Learn | `simulation` | writes the simulation of a lesson (a conversation or a document) |
| Learn | `tutor` | the helper answers a question about the task on screen |
| Learn | `pronunciation` | listens to the learner saying a line and grades it |
| Learn | `learn` | makes new flashcards |
| Translate | `translate` | translates text or photos and gives tips |
| Translate (result) | `followUp` | answers a question about a translation |
| Conversate (Talk in the code) | `interpret` | translates one spoken or typed line of a conversation |
| Conversate (Talk in the code) | `speak` | reads a line aloud with a natural voice (MP3) |
| Background | `POST /api/agent` | the agent updates the memory and plans lessons |
| Profile | `DELETE /api/account` | deletes the account (no AI) |

---

# LEARN

## 1. ACTION `lessons`

**What it does:** prepares new lessons for the Learn deck (one real situation + the phrases for it). Called when the deck is empty for today, when the user asks for a lesson, and to write the lessons the agent planned. After a new translation it is called only when the agent could not run.

### INPUT

**From the app** (`LessonsRequest`):

```json
{
  "action": "lessons",
  "trigger": "plan",
  "max": 1,
  "wish": null,
  "newEncounterId": null,
  "plans": [{ "topic": "Noodle shop", "focus": "3rd tone: 少, 少一點", "encounterId": "1764240000000" }],
  "waiting": [{ "title": "Ordering breakfast", "source": "new", "phrases": ["我要一份蛋餅", "多少錢？"] }],
  "dismissed": [{ "title": "Taking the bus", "reason": "notNow", "at": 1761200000000 }],
  "learned": [{ "...": "see Learned card" }],
  "history": [{ "...": "see History entry" }],
  "profile": { "...": "see Profile" },
  "context": { "localTime": "…" }
}
```

| Field | Description |
|---|---|
| `action` | always `"lessons"` |
| `trigger` | why: `open` (deck empty today), `encounter` (new translation, only when the agent could not run), `request` (the user asked), `plan` (lessons the agent planned) |
| `max` | how many lessons fit into the deck now (1–3) |
| `wish` | what the user wants to practise, only with `request` (checked by moderation) |
| `newEncounterId` | id of the new encounter, only with `encounter` (checked by moderation) |
| `plans[]` | only with `plan`: the agent's plans, one lesson each: `topic`, `focus`, `encounterId` |
| `waiting[]` | lessons already in the deck: `title`, `source`, `phrases` |
| `dismissed[]` | lessons the user removed: `title`, `reason` (`known`, `notNow`, `notInterested`), `at` (time) |
| `learned` | see Learned card |
| `history` | see History entry |
| `profile` | see Profile |
| `context.localTime` | the user's local date and time |

**To the AI:** system prompt `lessonsSystemPrompt` + Memory block + this data (`LessonsModelInput`).

```json
{
  "learner": { "...": "see Profile" },
  "memory": { "...": "see Memory" },
  "trigger": "plan",
  "minLessons": 1,
  "maxLessons": 1,
  "wish": null,
  "newEncounterId": null,
  "plans": [{ "topic": "…", "focus": "…", "encounterId": "…" }],
  "waitingLessons": [{ "title": "…", "source": "new", "phrases": ["…"] }],
  "dismissedLessons": [{ "title": "…", "reason": "notNow", "dismissedAt": "…" }],
  "alreadyLearned": [{ "...": "see Learned card" }],
  "encounters": [{ "...": "see History entry" }],
  "context": { "localTime": "…" }
}
```

| Field | Description |
|---|---|
| `learner` | the profile without empty fields |
| `memory` | see Memory; the memories are searched by the wish, the plans or the new encounter |
| `trigger` | why the lessons are asked for |
| `minLessons` | fewest lessons to return (0 after a new encounter: it may not be worth a lesson) |
| `maxLessons` | most lessons to return (1 when the user asked, the number of plans with `plan`) |
| `wish` | what the user wants to practise |
| `newEncounterId` | id of the new encounter |
| `plans` | the agent's plans; the AI writes exactly one lesson per plan, in the same order |
| `waitingLessons` | lessons already in the deck |
| `dismissedLessons` | lessons the user removed, with the reason and time |
| `alreadyLearned` | see Learned card |
| `encounters` | see History entry |
| `context.localTime` | the user's local date and time |

### OUTPUT

`LessonsResult`:

```json
{
  "lessons": [
    {
      "title": "Ordering *breakfast*",
      "emoji": "🥞",
      "source": "new",
      "encounterId": "1761200000000",
      "phrases": [{ "target": "我要一份蛋餅", "meaning": "One egg crêpe, please", "pronunciation": "wǒ yào yí fèn dànbǐng", "example": "老闆，我要一份蛋餅。", "exampleMeaning": "Boss, one egg crêpe, please." }]
    }
  ]
}
```

| Field | Description |
|---|---|
| `lessons[].title` | lesson name in the native language, key words in `*asterisks*` |
| `lessons[].emoji` | an emoji for the lesson |
| `lessons[].source` | `new` (new encounter), `review` (phrases to review), `stay` (the user's stay) |
| `lessons[].encounterId` | the encounter it is built on, `""` for a lesson about the stay |
| `lessons[].phrases[]` | see Lesson phrase |

---

## 2. ACTION `warmup`

**What it does:** prepares the warm-up of a lesson: which older phrases to review, and the exercises of "Build the phrase" when it is played. The games are drawn at random in the browser.

### INPUT

**From the app** (`WarmupRequest`):

```json
{
  "action": "warmup",
  "lesson": { "title": "Ordering breakfast", "phrases": [{ "...": "see Lesson phrase" }] },
  "learned": [{ "...": "see Learned card" }],
  "games": ["build", "speed", "cards", "match"],
  "count": 2,
  "profile": { "...": "see Profile" }
}
```

| Field | Description |
|---|---|
| `action` | always `"warmup"` |
| `lesson.title` | lesson name |
| `lesson.phrases` | see Lesson phrase |
| `learned` | the user's older phrases (see Learned card) |
| `games` | mini-games turned on, in random order: `cards`, `build`, `match`, `speed` |
| `count` | how many games the warm-up plays (the first `count` of `games`) |
| `profile` | see Profile |

**To the AI:** system prompt `warmupSystemPrompt` + Memory block + this data (`WarmupModelInput`).

```json
{
  "learner": { "...": "see Profile" },
  "memory": { "...": "see Memory" },
  "lesson": { "title": "…", "phrases": [{ "...": "see Lesson phrase" }] },
  "reviewPhrases": [{ "...": "see Learned card" }],
  "games": [{ "id": "build", "what": "…" }],
  "maxReviewPhrases": 3,
  "buildCount": 5
}
```

| Field | Description |
|---|---|
| `learner` | the profile without empty fields |
| `memory` | see Memory; the memories are searched by the lesson title and phrases |
| `lesson` | the lesson |
| `reviewPhrases` | older phrases to choose the review from |
| `games[]` | the games of this warm-up, each with `id` and `what` (what the game does) |
| `maxReviewPhrases` | most older phrases to review (3) |
| `buildCount` | how many "Build the phrase" exercises (5) |

### OUTPUT

`WarmupResult`:

```json
{
  "games": ["build", "speed"],
  "review": ["多少錢？"],
  "builds": [
    {
      "phrase": "我要一份蛋餅",
      "isNew": true,
      "meaning": "One egg crêpe, please",
      "pieces": ["我要", "一份", "蛋餅"],
      "extras": ["一杯"],
      "explanation": "一份 is a portion of food; a drink takes 一杯."
    }
  ]
}
```

| Field | Description |
|---|---|
| `games` | the mini-games, in the order they are played (without exercises, `build` is replaced by the next game) |
| `review` | older phrases to bring back |
| `builds[].phrase` | the phrase to build, in the learning language |
| `builds[].isNew` | `true` for a phrase of this lesson, `false` for an older phrase |
| `builds[].meaning` | the phrase in the native language (what the user sees) |
| `builds[].pieces` | the pieces of the phrase in the right order |
| `builds[].extras` | one or two pieces that do not belong to the phrase |
| `builds[].explanation` | how the phrase is built, or a tip |

`builds` is empty when "Build the phrase" is not played.

---

## 3. ACTION `simulation`

**What it does:** writes the simulation played after the warm-up: either a **conversation** (pick the right answer for each goal) or a **document** (a menu, notice or machine panel with tap tasks). The app asks for it as soon as the lesson opens, so it is ready after the warm-up.

### INPUT

**From the app** (`SimulationRequest`):

```json
{
  "action": "simulation",
  "lesson": { "title": "Ordering breakfast", "phrases": [{ "...": "see Lesson phrase" }] },
  "kind": null,
  "profile": { "...": "see Profile" }
}
```

| Field | Description |
|---|---|
| `action` | always `"simulation"` |
| `lesson.title` | lesson name |
| `lesson.phrases` | see Lesson phrase |
| `kind` | `conversation` or `document`: by where the lesson comes from (a photo → document, otherwise conversation), or the one the learner picked on the lesson screen. The app always sends it; missing = the AI chooses from the lesson topic |
| `profile` | see Profile |

**To the AI:** system prompt `simulationSystemPrompt` + Memory block + this data (`SimulationModelInput`).

```json
{
  "learner": { "...": "see Profile" },
  "memory": { "...": "see Memory" },
  "lesson": { "title": "…", "phrases": [{ "...": "see Lesson phrase" }] },
  "kind": "choose",
  "steps": 3,
  "documentTasks": 5
}
```

| Field | Description |
|---|---|
| `learner` | the profile without empty fields |
| `memory` | see Memory; the memories are searched by the lesson title and phrases |
| `lesson` | the lesson |
| `kind` | `conversation`, `document` or `choose` |
| `steps` | how many goals a conversation has (3) |
| `documentTasks` | how many tasks a document has (5) |

### OUTPUT

`SimulationResult`. Shared fields:

| Field | Description |
|---|---|
| `kind` | `conversation` or `document` |
| `scene` | one line about where the user is |
| `partner.name` | name of the other person |
| `partner.role` | who they are (seller, waiter…) |

A "spoken line" (`SpokenLine`) has `text` (in the learning language), `pronunciation` and `translation` (native language).

**Conversation:**

```json
{
  "kind": "conversation",
  "scene": "You are at a breakfast shop in Taipei.",
  "partner": { "name": "Mrs. Lin", "role": "shop owner" },
  "opening": { "text": "早安！要什麼？", "pronunciation": "zǎo'ān! yào shénme?", "translation": "Good morning! What would you like?" },
  "steps": [
    {
      "goal": "Order one egg crêpe.",
      "options": [
        { "text": "我要一份蛋餅。", "pronunciation": "…", "translation": "One egg crêpe, please.", "right": true, "why": "" },
        { "text": "我要一杯豆漿。", "pronunciation": "…", "translation": "One soy milk, please.", "right": false, "why": "This orders soy milk." }
      ],
      "reply": { "text": "好，三十五元。", "pronunciation": "…", "translation": "OK, 35 dollars." }
    }
  ],
  "tasks": []
}
```

| Field | Description |
|---|---|
| `opening` | the other person's first line, when they speak first (optional) |
| `steps[].goal` | what the user must get done, in the native language |
| `steps[].options[]` | 4 answers to pick from: a spoken line + `right` + `why` (what a wrong answer says instead) |
| `steps[].reply` | the other person's reply to the right answer |
| `tasks` | empty |

**Document:**

```json
{
  "kind": "document",
  "scene": "You are at a breakfast shop with 100 dollars.",
  "partner": { "name": "", "role": "" },
  "steps": [],
  "document": {
    "style": "menu",
    "title": { "text": "早餐", "pronunciation": "zǎocān", "meaning": "Breakfast" },
    "sections": [
      {
        "id": "s1",
        "heading": { "text": "蛋餅類", "pronunciation": "dànbǐng lèi", "meaning": "Egg crêpes" },
        "items": [{ "id": "i1", "text": "原味", "pronunciation": "yuánwèi", "meaning": "plain", "price": 35 }]
      }
    ]
  },
  "tasks": [
    {
      "kind": "decide",
      "prompt": "Choose one egg crêpe and one drink for at most 70 dollars.",
      "targets": [],
      "options": [],
      "answer": 0,
      "budget": 70,
      "pickFrom": ["s1", "s2"],
      "why": "A plain crêpe and a black tea cost 55 dollars."
    }
  ]
}
```

| Field | Description |
|---|---|
| `document.style` | `menu`, `notice` or `panel` (machine panel) |
| `document.title` | title of the document: `text`, `pronunciation`, `meaning` |
| `document.sections[].id` | id of the section |
| `document.sections[].heading` | section heading: `text`, `pronunciation`, `meaning` |
| `document.sections[].items[].id` | id of the item (a line or a button that can be tapped) |
| `document.sections[].items[].text` | the item in the learning language |
| `document.sections[].items[].pronunciation` | how to say it |
| `document.sections[].items[].meaning` | meaning in the native language |
| `document.sections[].items[].price` | price, `0` = no price |
| `tasks[].kind` | `find` (tap the part), `read` (pick the answer), `check` (yes / no, then tap where it shows), `decide` (tap several items) |
| `tasks[].prompt` | the task, in the native language |
| `tasks[].targets` | ids of the items or sections that answer it (`find`, `check`, `decide` without `pickFrom`) |
| `tasks[].options` | answers to pick from (`read`) |
| `tasks[].answer` | `read`: index of the right option; `check`: 0 = yes, 1 = no |
| `tasks[].budget` | `decide`: money the user has, `0` = no limit |
| `tasks[].pickFrom` | `decide`: sections to take one item from each |
| `tasks[].why` | one sentence explaining the right answer, in the native language |

---

## 4. ACTION `tutor`

**What it does:** the helper during the warm-up and the simulation. Answers about the task on screen: one of the helper buttons, or the user's own question.

### INPUT

**From the app** (`TutorRequest`):

```json
{
  "action": "tutor",
  "kind": "hint",
  "question": null,
  "lessonTitle": "Ordering breakfast",
  "task": {
    "game": "build",
    "phrase": "我要一份蛋餅",
    "meaning": "One egg crêpe, please",
    "pronunciation": "wǒ yào yí fèn dànbǐng",
    "options": ["蛋餅", "我要", "一杯", "一份"],
    "right": "我要一份蛋餅",
    "chosen": "我要一杯蛋餅",
    "stage": "wrong"
  },
  "conversation": [{ "role": "user", "text": "…" }, { "role": "ai", "text": "…" }],
  "profile": { "...": "see Profile" }
}
```

| Field | Description |
|---|---|
| `action` | always `"tutor"` |
| `kind` | what the helper should do: `hint`, `slow`, `remember`, `characters`, `real`, `breakdown`, `example`, `difference`, `why`, `question` |
| `question` | the user's own question, only with `question` (checked by moderation) |
| `lessonTitle` | lesson name |
| `task.game` | where the user is: `cards`, `build`, `match`, `speed` or `simulation` |
| `task.goal` | simulation: what the user must get done now |
| `task.document` | document task: the whole document as text, each part with its id |
| `task.phrase` | the phrase being practised (`""` in a simulation) |
| `task.meaning` | its meaning |
| `task.pronunciation` | its pronunciation |
| `task.sentence` | simulation: what the other person said last |
| `task.translation` | that sentence in the native language |
| `task.options` | the options on screen (build: the pieces) |
| `task.right` | build: the right phrase |
| `task.chosen` | build: the user's wrong order; match / speed: the phrase that was mixed up with this one |
| `task.stage` | `before` (not answered yet), `after` (answered right), `wrong` (answered wrong) |
| `conversation` | the helper conversation about this task so far |
| `profile` | see Profile |

**To the AI:** system prompt `tutorSystemPrompt` + Memory block + this data (`TutorModelInput`).

```json
{
  "learner": { "...": "see Profile" },
  "memory": { "...": "see Memory" },
  "kind": "hint",
  "question": null,
  "lessonTitle": "Ordering breakfast",
  "task": { "...": "same as above" },
  "conversation": [{ "role": "user", "text": "…" }]
}
```

| Field | Description |
|---|---|
| `learner` | the profile without empty fields |
| `memory` | see Memory; the memories are searched by the question, the phrase or the goal |
| `kind` | what the helper should do |
| `question` | the user's own question |
| `lessonTitle` | lesson name |
| `task` | the task on screen (same fields as above) |
| `conversation` | the last messages of the helper conversation |

### OUTPUT

Same shape as `followUp`:

```json
{ "answer": "Look at the measure word: food takes **一份**, a drink **一杯**." }
```

| Field | Description |
|---|---|
| `answer` | the helper's answer as short Markdown in the native language |

---

## 5. ACTION `pronunciation`

**What it does:** "Say it aloud" in the conversation simulation. The user records the right answer; the recording goes straight to an audio model (`gpt-audio-1.5`), which says what it heard and grades it. Only for languages without the Latin script.

### INPUT

**From the app** (`PronunciationRequest`):

```json
{
  "action": "pronunciation",
  "audio": "<WAV as base64>",
  "line": { "text": "我要一份蛋餅。", "pronunciation": "wǒ yào yí fèn dànbǐng" },
  "language": "Chinese (Traditional)",
  "profile": { "...": "see Profile" }
}
```

| Field | Description |
|---|---|
| `action` | always `"pronunciation"` |
| `audio` | the recording, a WAV file as base64 (about 20 seconds at most) |
| `line.text` | the line the user tried to say |
| `line.pronunciation` | its pronunciation |
| `language` | language of the line |
| `profile` | see Profile |

**To the AI:** system prompt `pronunciationSystemPrompt` + Memory block, then the recording + this data (`PronunciationModelInput`).

```json
{
  "learner": { "...": "see Profile" },
  "memory": { "...": "see Memory" },
  "language": "Chinese (Traditional)",
  "target": { "text": "我要一份蛋餅。", "pronunciation": "wǒ yào yí fèn dànbǐng" }
}
```

| Field | Description |
|---|---|
| `learner` | the profile without empty fields |
| `memory` | see Memory; the memories are searched by the line |
| `language` | language of the line |
| `target` | the line the user should have said |

### OUTPUT

`PronunciationResult`:

```json
{ "heard": "wǒ yào yí fèn dànbǐng", "grade": "almost", "feedback": "Good! Make the 3rd tone of 我 lower." }
```

| Field | Description |
|---|---|
| `heard` | what the AI really heard, in the pronunciation writing |
| `grade` | `good` (right), `almost` (understandable with a slip), `wrong` (not the line) |
| `feedback` | one tip in the native language |

---

## 6. ACTION `learn`

**What it does:** makes new flashcards from the user's saved translations.

### INPUT

**From the app** (`LearnRequest`):

```json
{
  "action": "learn",
  "count": 10,
  "learned": [{ "...": "see Learned card" }],
  "history": [{ "...": "see History entry" }],
  "profile": { "...": "see Profile" }
}
```

| Field | Description |
|---|---|
| `action` | always `"learn"` |
| `count` | how many cards to make |
| `learned` | see Learned card |
| `history` | see History entry |
| `profile` | see Profile |

**To the AI:** system prompt `learnSystemPrompt` + Memory block + this data (`LearnModelInput`).

```json
{
  "learner": { "...": "see Profile" },
  "memory": { "...": "see Memory" },
  "count": 10,
  "alreadyLearned": [{ "...": "see Learned card" }],
  "encounters": [{ "...": "see History entry" }]
}
```

| Field | Description |
|---|---|
| `learner` | the profile without empty fields |
| `memory` | see Memory; only the notebook |
| `count` | how many cards to make |
| `alreadyLearned` | see Learned card |
| `encounters` | see History entry |

### OUTPUT

`LearnResult`:

```json
{
  "cards": [
    { "target": "豆漿", "meaning": "soy milk", "pronunciation": "dòujiāng (doe-jyahng)", "context": "From the breakfast shop menu." }
  ]
}
```

| Field | Description |
|---|---|
| `cards[].target` | word or phrase in the learning language |
| `cards[].meaning` | meaning in the native language |
| `cards[].pronunciation` | how to say it |
| `cards[].context` | where the card comes from |

---

# TRANSLATE

## 7. ACTION `translate`

**What it does:** translates typed text or 1–5 photos and gives tips for the chosen prompt mode. The translation itself is not moderated: a threatening message must be understandable. After it is saved, the app starts the agent in the background (see `POST /api/agent`).

### INPUT

**From the app** (`TranslateRequest`):

```json
{
  "action": "translate",
  "input": { "images": ["<user id>/<photo id>.jpg"] },
  "help": { "mode": "Help me order", "instruction": null },
  "languages": { "from": "Chinese (Traditional)", "to": "English" },
  "profile": { "...": "see Profile" },
  "context": { "localTime": "Friday, 23 Oct 2026, 08:15" }
}
```

| Field | Description |
|---|---|
| `action` | always `"translate"` |
| `input.text` | the typed text (only when there are no photos) |
| `input.images` | the photos, in order, as paths in the user's photo storage (only when there is no text) |
| `help.mode` | the prompt mode: `Translate only`, `What should I do?`, `Help me order`, `Custom prompt` (older saved encounters may hold `Auto`, `Just translate`, `Recommend for me` or `Help me say it`; the app maps them to today's modes) |
| `help.instruction` | the user's own instruction, only for `Custom prompt` |
| `languages.from` | language of the text, or `Detect` |
| `languages.to` | language of the translation |
| `profile` | see Profile |
| `context.localTime` | the user's local date and time |

**To the AI** (one call per photo, or one call for the text): system prompt `translateSystemPrompt` + Memory block + this data (`TranslateModelInput`) + the photo.

```json
{
  "languagePair": { "from": "Chinese (Traditional)", "to": "English" },
  "helpMode": "Help me order",
  "customInstruction": null,
  "text": null,
  "photoCount": 1,
  "learner": { "...": "see Profile" },
  "memory": { "...": "see Memory" },
  "context": { "localTime": "Friday, 23 Oct 2026, 08:15" }
}
```

| Field | Description |
|---|---|
| `languagePair` | `from` = language of the text, `to` = language of the translation |
| `helpMode` | prompt mode |
| `customInstruction` | the user's own instruction, only for `Custom prompt` |
| `text` | the text to translate (missing with a photo) |
| `photoCount` | 1 when a photo is attached (missing with text) |
| `learner` | the profile without empty fields |
| `memory` | see Memory; only the notebook (the text is not known before the call) |
| `context.localTime` | the user's local date and time |

**To the AI, second call** (only with 2 or more photos): system prompt `summarySystemPrompt` + this data (`SummaryModelInput`). It writes one title and one set of tips for all photos.

```json
{
  "helpMode": "Help me order",
  "customInstruction": null,
  "photos": [{ "original": "…", "translation": "…", "title": "…", "situation": "…", "whatToDo": "…" }],
  "learner": { "...": "see Profile" },
  "context": { "localTime": "…" }
}
```

| Field | Description |
|---|---|
| `helpMode` | prompt mode |
| `customInstruction` | the user's own instruction, only for `Custom prompt` |
| `photos` | the result of the first call for each photo |
| `learner` | the profile without empty fields |
| `context.localTime` | the user's local date and time |

### OUTPUT

A stream of `TranslateStreamEvent` lines: `head` (title, situation and layout of a photo, as soon as
they are written), `piece` (one piece of a photo, the moment it is complete), then `done` with the
whole `TranslationResult`, which replaces what was shown; or `error` at any point.

```json
{"type":"head","page":0,"title":"Breakfast menu prices","situation":"menu","layout":"menu"}
{"type":"piece","page":0,"piece":{"role":"heading","original":"蛋餅","translation":"Egg crêpes","value":"","group":1,"align":"start"}}
{"type":"done","result":{ "...": "TranslationResult, below" }}
```

`TranslationResult`:

```json
{
  "title": "Breakfast menu prices",
  "situation": "menu",
  "pages": [
    {
      "original": "蛋餅\n原味蛋餅 $35",
      "translation": "Egg crêpes\nPlain egg crêpe $35",
      "layout": "menu",
      "pieces": [
        { "role": "heading", "original": "蛋餅", "translation": "Egg crêpes", "value": "", "group": 1, "align": "start" },
        { "role": "item", "original": "原味蛋餅", "translation": "Plain egg crêpe", "value": "$35", "group": 1, "align": "start" }
      ]
    }
  ],
  "whatToDo": "- ✅ **蛋餅** – no meat"
}
```

The AI returns `title`, `situation`, `layout`, `pieces` and `whatToDo` for each photo (`ScenePart`); the server adds the plain `original` and `translation` built from the pieces.

| Field | Description |
|---|---|
| `title` | name of the encounter |
| `situation` | type of situation (menu, sign, machine…) |
| `pages[]` | one page per photo (one page for text) |
| `pages[].original` | the original text as plain text, built from the pieces (areas apart by an empty line) |
| `pages[].translation` | the full translation as plain text, built the same way |
| `pages[].layout` | what the scene is, in a word or two of the native language (menu, sign, ticket machine…) |
| `pages[].pieces[]` | the text of the scene piece by piece, in reading order |
| `pieces[].role` | title, heading, text, item, label, field, button, note, warning, small, or any other short word the AI chooses |
| `pieces[].original` / `translation` | the piece as written, and translated |
| `pieces[].value` | a price, number, time, date or code of the piece, as written; can be empty |
| `pieces[].group` | pieces in one area of the scene (a box, a section, a panel) share the number |
| `pieces[].align` | `start`, `center` or `end` |
| `whatToDo` | tips for the chosen prompt mode as Markdown, can be empty |

---

## 8. ACTION `followUp`

**What it does:** answers a question about a translation the user already has. A photo can be attached to the question.

### INPUT

**From the app** (`FollowUpRequest`):

```json
{
  "action": "followUp",
  "question": "Is the egg crêpe vegetarian?",
  "image": null,
  "encounter": {
    "languages": { "from": "Chinese (Traditional)", "to": "English" },
    "title": "Breakfast menu prices",
    "situation": "menu",
    "pages": [{ "original": "…", "translation": "…" }],
    "whatToDo": "…",
    "messages": [{ "role": "user", "text": "…" }, { "role": "ai", "text": "…" }]
  },
  "profile": { "...": "see Profile" }
}
```

| Field | Description |
|---|---|
| `action` | always `"followUp"` |
| `question` | the user's question (checked by moderation) |
| `image` | a photo attached to the question, as a path in the user's photo storage (optional) |
| `encounter.languages` | language pair of the translation |
| `encounter.title` | name of the encounter |
| `encounter.situation` | type of situation |
| `encounter.pages[]` | the original and the translation of each page |
| `encounter.whatToDo` | the tips |
| `encounter.messages` | earlier questions (`user`) and answers (`ai`) |
| `profile` | see Profile |

**To the AI:** system prompt `followUpSystemPrompt` + Memory block + this data (`FollowUpModelInput`) + the photo, if there is one.

```json
{
  "learner": { "...": "see Profile" },
  "memory": { "...": "see Memory" },
  "encounter": { "languages": {}, "title": "…", "situation": "…", "pages": [{ "original": "…", "translation": "…" }], "whatToDo": "…" },
  "conversation": [{ "role": "user", "text": "…" }, { "role": "ai", "text": "…" }],
  "question": "Is the egg crêpe vegetarian?",
  "photoAttached": null
}
```

| Field | Description |
|---|---|
| `learner` | the profile without empty fields |
| `memory` | see Memory; the memories are searched by the question |
| `encounter` | the translation the question is about (without `messages`) |
| `conversation` | earlier questions and answers (text only) |
| `question` | the user's question |
| `photoAttached` | `true` when a photo is attached |

### OUTPUT

A stream of `AnswerStreamEvent` lines: the answer (short Markdown in the native language) bit by
bit as `delta`, then `done`; or `error`. The model writes plain Markdown here, not JSON.

```json
{"type":"delta","text":"Usually yes, but some shops fry it in lard. Ask: "}
{"type":"delta","text":"**請問蛋餅是素的嗎？** (qǐngwèn dànbǐng shì sù de ma?)"}
{"type":"done"}
```

---

# TALK

## 9. ACTION `interpret`

**What it does:** Conversate mode (`Talk.tsx`). Translates one spoken or typed line for the other person in the conversation.

### INPUT

**From the app** (`InterpretRequest`):

```json
{
  "action": "interpret",
  "speaker": "me",
  "utterance": "One egg crêpe, please.",
  "languages": { "mine": "English", "theirs": "Chinese (Traditional)" },
  "conversation": [{ "speaker": "them", "said": "…", "translation": "…" }],
  "profile": { "...": "see Profile" }
}
```

| Field | Description |
|---|---|
| `action` | always `"interpret"` |
| `speaker` | who said it: `me` (the user) or `them` (the other person) |
| `utterance` | what was said |
| `languages.mine` | the user's language |
| `languages.theirs` | the other person's language |
| `conversation[]` | the conversation so far, oldest first: `speaker`, `said`, `translation` |
| `profile` | see Profile |

**To the AI:** system prompt `interpretSystemPrompt` + Memory block + this data (`InterpretModelInput`).

```json
{
  "learner": { "...": "see Profile" },
  "memory": { "...": "see Memory" },
  "speaker": "me",
  "spokenIn": "English",
  "translateInto": "Chinese (Traditional)",
  "learning": "Chinese (Traditional)",
  "conversation": [{ "speaker": "them", "said": "…", "translation": "…" }],
  "utterance": "One egg crêpe, please."
}
```

| Field | Description |
|---|---|
| `learner` | the profile without empty fields |
| `memory` | see Memory; only the notebook |
| `speaker` | `me` or `them` |
| `spokenIn` | language of the line |
| `translateInto` | language to translate it into |
| `learning` | language the pronunciation is for |
| `conversation[]` | the last lines of the conversation |
| `utterance` | what was said |

### OUTPUT

`InterpretResult`:

```json
{
  "translation": "請給我一份蛋餅。",
  "pronunciation": "qǐng gěi wǒ yí fèn dànbǐng",
  "note": "",
  "title": "Ordering breakfast"
}
```

| Field | Description |
|---|---|
| `translation` | the line in the other person's language |
| `pronunciation` | pronunciation in the learning language |
| `note` | a short tip for the user (politeness, a misunderstanding), can be empty |
| `title` | name of the conversation |

## 9b. ACTION `speak`

**What it does:** reads one line of a conversation aloud with a natural voice (`gpt-4o-mini-tts`,
voice "coral", a little slower and clearer than usual). The app plays it after the user's line is
translated (for the local person) and on the 🔊 of a line; each line is fetched once and cached in
the browser. When the call fails, the browser's own voice reads the line. It counts toward the daily limit.

**From the app** (`SpeakRequest`):

```json
{ "action": "speak", "text": "請給我一份蛋餅。", "language": "Chinese (Traditional)" }
```

**Answer:** `audio/mpeg` (MP3), not JSON. Errors are JSON with an HTTP error status.

---

# AGENT

## 10. `POST /api/agent`

**What it does:** one run of the agent (`app/api/agent/agent.ts`). After something happens, the agent reads the notebook and the new activity, and keeps the memory up to date: it rewrites notebook sections, saves or removes memories, and may plan lessons. The app then writes the planned lessons with the `lessons` action (trigger `plan`). When the run fails, the app falls back to the plain `lessons` call.

The browser calls it in the background, one run at a time:

| Trigger | When |
|---|---|
| `lessonDone` | a lesson ended |
| `encounter` | a new translation was saved: only saved as a memory, by the code; **no model runs** and it does not count as a run. The app logs it as activity for the next real run and asks `lessons` (trigger `encounter`) itself |
| `daily` | the first app open of the day: tidy the notebook, check the plan (once a day, `notebook.consolidated_on`) |
| `wish` | a lesson wish (prepared; the wish under + goes straight to `lessons` for speed) |

### INPUT

**From the app** (`AgentRequest`):

```json
{
  "trigger": { "kind": "encounter", "text": "New translation \"Noodle shop menu\": menu\nText: 牛肉麵 120 元 …", "encounterId": "1764240000000" },
  "profile": { "...": "see Profile" },
  "lessonSlots": 2,
  "today": "2026-11-28"
}
```

| Field | Description |
|---|---|
| `trigger.kind` | `lessonDone`, `encounter`, `daily` or `wish` |
| `trigger.text` | what happened, in a few words (max. 1500 characters) |
| `trigger.encounterId` | the encounter, with `encounter` (and `lessonDone` of a lesson built on one) |
| `profile` | see Profile |
| `lessonSlots` | free places in the deck (0–3): how many lessons the agent may plan |
| `today` | the user's local date (YYYY-MM-DD), for the daily run |

Checks before the run: a `daily` run already done today is skipped; a new translation with a serious problem (Moderation API) is skipped, so it is not remembered and gets no lesson; at most 20 runs per user and day (`count_agent_run()`).

**To the AI** (`gpt-5.4-mini`, function calling, at most 8 steps): system prompt `agentSystemPrompt` + this data. Every step is exactly one tool call; the last step is forced to `finish`.

```json
{
  "learner": { "...": "see Profile" },
  "trigger": { "kind": "lessonDone", "text": "Lesson \"Noodle shop\" finished" },
  "today": "2026-11-28 (Saturday)",
  "notebook": "## Who\n- student in Taipei, vegetarian\n\n## Skills\n- 3rd tone: mixes up 少 and 小",
  "activity": [{ "kind": "warmup", "text": "Build: 2/4 right; wrong: 少一點", "when": "2026-11-28 10:12" }],
  "lessonSlots": 2
}
```

| Field | Description |
|---|---|
| `learner` | the profile without empty fields |
| `trigger` | what happened |
| `today` | date and weekday |
| `notebook` | the current notebook (see Memory) |
| `activity[]` | plain facts from the app since the last run, oldest first: `kind`, `text`, `when` |
| `lessonSlots` | how many lessons the agent may plan |

**Tools** (strict JSON schemas; the code checks every call and sends an error back to the model, which then corrects it):

| Tool | Arguments | What it does |
|---|---|---|
| `think` | `thought` | reasoning before acting (chain of thought), changes nothing |
| `edit_notebook` | `section` (`who`, `skills`, `plan`), `text` | replaces one section; the notebook stays under 2000 characters |
| `remember` | `kind` (`note`, `encounter`, `lesson`), `text`, `sourceId` | saves a memory with its embedding; a near duplicate is refused |
| `search_memory` | `query`, `kind` | the 5 memories closest in meaning (RAG) |
| `forget` | `id` | removes a wrong or outdated memory |
| `create_lesson` | `topic`, `focus`, `encounterId` | plans a lesson (at most `lessonSlots`) |
| `finish` | `summary` | ends the run |

### OUTPUT

`AgentResponse`:

```json
{
  "summary": "Saved the tone mistake, updated skills, planned a lesson on the 3rd tone.",
  "lessons": [{ "topic": "3rd tone: 少 and similar words", "focus": "少, 少一點, 小" }],
  "finished": true,
  "skipped": false,
  "trace": [{ "tool": "think", "args": { "thought": "…" }, "result": "ok" }]
}
```

| Field | Description |
|---|---|
| `summary` | one sentence for developers: what the run did |
| `lessons[]` | the planned lessons (`LessonPlan`): `topic`, `focus`, `encounterId` (only when the lesson builds on an encounter) |
| `finished` | `false` when the run stopped before `finish`; the activity is then kept for the next run |
| `skipped` | `true` when nothing ran (daily run done already, translation stopped by moderation) |
| `trace[]` | only in development: every step with `tool`, `args`, `result`, `error` |

Errors: `401` not signed in, `400` unknown trigger / missing profile or date, `429` daily limit of runs reached, `500` the run failed.

---

# PROFILE

## 11. `DELETE /api/account`

**What it does:** deletes the signed-in user's photos and account (no AI). The database rows (profile, encounters, cards, usage, and the agent's activity, notebook and memories) go with the account (on delete cascade).

### INPUT

No body. The user comes from the sign-in session.

### OUTPUT

```json
{ "deleted": true }
```

| Field | Description |
|---|---|
| `deleted` | `true` when the account was deleted |

**"What the app knows about you"** on the Profile screen uses no API route: the browser reads and changes the notebook and the memories directly in Supabase (`app/agentMemory.ts`); row level security keeps it to the user's own rows.

---

# SHARED PARTS

## Profile

Part of the input of every AI action. The AI gets it as `learner`: the same text fields, without the empty ones.

```json
{
  "native": "English",
  "learning": "Chinese (Traditional)",
  "country": "Taiwan",
  "reason": "One-semester exchange",
  "level": "Beginner",
  "nationality": "British",
  "age": "22",
  "occupation": "Student",
  "note": "Vegetarian, allergic to peanuts",
  "feedback": "Keep explanations short"
}
```

| Field | Description |
|---|---|
| `native` | native language |
| `learning` | language the user is learning |
| `country` | destination country |
| `reason` | reason for travel |
| `level` | Beginner, Intermediate or Advanced |
| `nationality` | nationality (optional) |
| `age` | age (optional) |
| `occupation` | occupation (optional) |
| `note` | personal note, e.g. diet or allergies (optional) |
| `feedback` | the user's request for how the AI should answer (optional) |

## Memory (`MemoryInput`)

What the app remembers about the learner, added by the server (context builder, `app/api/agent/context.ts`) to the input of every AI action except the multi-photo summary. Missing while the app knows nothing; when reading it fails, the action runs without it. The system prompt then gets a `[Memory]` block that says how to use it.

```json
{
  "notebook": "## Who\n- student in Taipei, vegetarian\n\n## Skills\n- 3rd tone: mixes up 少 and 小\n\n## Plan\n- ordering food politely",
  "memories": ["2026-11-27, noodle shop: mixed up the tone of 少"]
}
```

| Field | Description |
|---|---|
| `notebook` | the agent's notebook: Markdown with the sections `## Who`, `## Skills`, `## Plan`, at most 2000 characters, written in the native language |
| `memories` | up to 3 memories closest in meaning to the request (embeddings `text-embedding-3-small`, similarity at least 0.3); each action says above what it searches by |

## Learned card (`LearnedCard`)

Used in `learned` / `alreadyLearned` / `reviewPhrases`.

| Field | Description |
|---|---|
| `target` | word or phrase in the learning language |
| `meaning` | its meaning |
| `context` | where it comes from |
| `status` | `got-it` (learned) or `again` (not learned yet) |

## History entry (`HistoryEntry`)

A saved translation used as learning material. Used in `history` / `encounters`.

| Field | Description |
|---|---|
| `id` | id of the encounter |
| `savedAt` | when it was saved (ISO time) |
| `title` | name of the encounter |
| `situation` | type of situation |
| `original` | the original text |
| `translation` | the translation |
| `questions` | the user's questions about it |

## Lesson phrase (`LessonPhrase`)

| Field | Description |
|---|---|
| `target` | short phrase in the learning language (its length fits the user's level) |
| `meaning` | meaning in the native language |
| `pronunciation` | how to say it |
| `example` | a short sentence from the situation that uses it (optional) |
| `exampleMeaning` | the example in the native language (optional) |
