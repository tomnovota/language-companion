# API calls

All AI calls go to `POST /api/companion`. The field `action` says which call it is.
All shapes are defined in `app/contract.ts`. Parts used by several calls (profile, learned card,
history entry, lesson word) are described once at the end, in **Shared parts**.

| Part of the app | Action | What it does |
|---|---|---|
| Learn | `lessons` | prepares new lessons for the deck |
| Learn | `warmup` | plans the mini-games of a lesson |
| Learn | `simulation` | writes the simulation of a lesson (a conversation or a document) |
| Learn | `tutor` | the helper answers a question about the task on screen |
| Learn | `learn` | makes new flashcards |
| Translate | `translate` | translates text or photos and gives tips |
| Translate (result) | `followUp` | answers a question about a translation |
| Talk | `interpret` | translates one spoken line of a conversation |
| Profile | `DELETE /api/account` | deletes the account (no AI) |

---

# LEARN

## 1. ACTION `lessons`

**What it does:** prepares new lessons for the Learn deck (one real situation + the words for it). Called when the deck is empty for today, after a new encounter is saved, or when the user asks for a lesson.

### INPUT

**From the app** (`LessonsRequest`):

```json
{
  "action": "lessons",
  "trigger": "open",
  "max": 3,
  "wish": null,
  "newEncounterId": null,
  "waiting": [{ "title": "Ordering breakfast", "source": "new", "words": ["蛋餅", "豆漿"] }],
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
| `trigger` | why: `open` (deck empty today), `encounter` (new encounter saved), `request` (the user asked) |
| `max` | how many lessons fit into the deck now (1–3) |
| `wish` | what the user wants to practise, only with `request` |
| `newEncounterId` | id of the new encounter, only with `encounter` |
| `waiting[]` | lessons already in the deck: `title`, `source`, `words` |
| `dismissed[]` | lessons the user removed: `title`, `reason` (`known`, `notNow`, `notInterested`), `at` (time) |
| `learned` | see Learned card |
| `history` | see History entry |
| `profile` | see Profile |
| `context.localTime` | the user's local date and time |

**To the AI:** system prompt `lessonsSystemPrompt` + this data (`LessonsModelInput`).

```json
{
  "learner": { "...": "see Profile" },
  "trigger": "open",
  "minLessons": 1,
  "maxLessons": 3,
  "wish": null,
  "newEncounterId": null,
  "waitingLessons": [{ "title": "…", "source": "new", "words": ["…"] }],
  "dismissedLessons": [{ "title": "…", "reason": "notNow", "dismissedAt": "…" }],
  "alreadyLearned": [{ "...": "see Learned card" }],
  "encounters": [{ "...": "see History entry" }],
  "context": { "localTime": "…" }
}
```

| Field | Description |
|---|---|
| `learner` | the profile without empty fields |
| `trigger` | why the lessons are asked for |
| `minLessons` | fewest lessons to return (0 after a new encounter: it may not be worth a lesson) |
| `maxLessons` | most lessons to return (1 when the user asked) |
| `wish` | what the user wants to practise |
| `newEncounterId` | id of the new encounter |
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
      "why": "From the breakfast menu you saved. You will be able to order an egg crêpe.",
      "source": "new",
      "encounterId": "1761200000000",
      "words": [{ "target": "蛋餅", "meaning": "egg crêpe", "pronunciation": "dànbǐng", "example": "我要一份蛋餅。", "exampleMeaning": "One egg crêpe, please." }]
    }
  ]
}
```

| Field | Description |
|---|---|
| `lessons[].title` | lesson name in the native language, key words in `*asterisks*` |
| `lessons[].emoji` | an emoji for the lesson |
| `lessons[].why` | where the lesson comes from and what the user will be able to do |
| `lessons[].source` | `new` (new encounter), `review` (words to review), `stay` (the user's stay) |
| `lessons[].encounterId` | the encounter it is built on, `""` for a lesson about the stay |
| `lessons[].words[]` | see Lesson word |

---

## 2. ACTION `warmup`

**What it does:** plans the warm-up of a lesson: which mini-games to play, which older words to review, and the sentences for "Fill the gap".

### INPUT

**From the app** (`WarmupRequest`):

```json
{
  "action": "warmup",
  "lesson": { "title": "Ordering breakfast", "words": [{ "...": "see Lesson word" }] },
  "learned": [{ "...": "see Learned card" }],
  "games": ["cards", "gap", "match", "speed"],
  "pick": "ai",
  "profile": { "...": "see Profile" }
}
```

| Field | Description |
|---|---|
| `action` | always `"warmup"` |
| `lesson.title` | lesson name |
| `lesson.words` | see Lesson word |
| `learned` | the user's older words (see Learned card) |
| `games` | mini-games turned on: `cards`, `gap`, `match`, `speed` |
| `pick` | `ai` (the AI picks the games) or `random` (games already chosen, in order) |
| `profile` | see Profile |

**To the AI:** system prompt `warmupSystemPrompt` + this data (`WarmupModelInput`).

```json
{
  "learner": { "...": "see Profile" },
  "lesson": { "title": "…", "words": [{ "...": "see Lesson word" }] },
  "reviewWords": [{ "...": "see Learned card" }],
  "games": [{ "id": "gap", "what": "…" }],
  "pick": "ai",
  "maxGames": 2,
  "maxReviewWords": 3,
  "gapCount": 5
}
```

| Field | Description |
|---|---|
| `learner` | the profile without empty fields |
| `lesson` | the lesson |
| `reviewWords` | older words to choose the review from |
| `games[]` | games to choose from (or to keep), each with `id` and `what` (what the game does) |
| `pick` | `ai` (choose) or `fixed` (keep as they are) |
| `maxGames` | most games in a warm-up (2) |
| `maxReviewWords` | most older words to review (3) |
| `gapCount` | how many "Fill the gap" sentences (5) |

### OUTPUT

`WarmupResult`:

```json
{
  "games": ["cards", "gap"],
  "reason": "Cards first to meet the words, then sentences to use them.",
  "review": ["豆漿"],
  "gaps": [
    {
      "word": "蛋餅",
      "isNew": true,
      "sentence": "我要一份___。",
      "hint": "One egg crêpe, please.",
      "options": ["蛋餅", "豆漿", "紅茶"],
      "answer": 0,
      "explanation": "蛋餅 is the egg crêpe."
    }
  ]
}
```

| Field | Description |
|---|---|
| `games` | the mini-games, in the order they are played |
| `reason` | why the AI chose them (`""` when random) |
| `review` | older words to bring back |
| `gaps[].word` | the word being practised |
| `gaps[].isNew` | `true` for a word of this lesson, `false` for an older word |
| `gaps[].sentence` | a sentence in the learning language with `___` for the word |
| `gaps[].hint` | the whole sentence in the native language |
| `gaps[].options` | words to choose from |
| `gaps[].answer` | index of the right option |
| `gaps[].explanation` | why the answer is right, or a tip |

`gaps` is empty when "Fill the gap" is not played.

---

## 3. ACTION `simulation`

**What it does:** writes the simulation played after the warm-up: either a **conversation** (pick the right answer for each goal) or a **document** (a menu, notice or machine panel with tap tasks).

### INPUT

**From the app** (`SimulationRequest`):

```json
{
  "action": "simulation",
  "lesson": { "title": "Ordering breakfast", "words": [{ "...": "see Lesson word" }] },
  "kind": null,
  "profile": { "...": "see Profile" }
}
```

| Field | Description |
|---|---|
| `action` | always `"simulation"` |
| `lesson.title` | lesson name |
| `lesson.words` | see Lesson word |
| `kind` | `conversation` or `document`; missing = the AI chooses from the lesson topic |
| `profile` | see Profile |

**To the AI:** system prompt `simulationSystemPrompt` + this data (`SimulationModelInput`).

```json
{
  "learner": { "...": "see Profile" },
  "lesson": { "title": "…", "words": [{ "...": "see Lesson word" }] },
  "kind": "choose",
  "steps": 3,
  "documentTasks": 5
}
```

| Field | Description |
|---|---|
| `learner` | the profile without empty fields |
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
| `steps[].options[]` | answers to pick from: a spoken line + `right` + `why` (what a wrong answer says instead) |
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
    "game": "gap",
    "word": "蛋餅",
    "meaning": "egg crêpe",
    "pronunciation": "dànbǐng",
    "sentence": "我要一份___。",
    "translation": "One egg crêpe, please.",
    "options": ["蛋餅", "豆漿", "紅茶"],
    "right": "蛋餅",
    "chosen": "豆漿",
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
| `question` | the user's own question, only with `question` |
| `lessonTitle` | lesson name |
| `task.game` | where the user is: `cards`, `gap`, `match`, `speed` or `simulation` |
| `task.goal` | simulation: what the user must get done now |
| `task.document` | document task: the whole document as text, each part with its id |
| `task.word` | the word being practised |
| `task.meaning` | its meaning |
| `task.pronunciation` | its pronunciation |
| `task.sentence` | gap: the sentence with `___`; simulation: what the other person said last |
| `task.translation` | the sentence in the native language |
| `task.options` | the options on screen |
| `task.right` | gap: the right option |
| `task.chosen` | gap: the option the user chose; match / speed: the word that was mixed up with this one |
| `task.stage` | `before` (not answered yet), `after` (answered right), `wrong` (answered wrong) |
| `conversation` | the helper conversation about this task so far |
| `profile` | see Profile |

**To the AI:** system prompt `tutorSystemPrompt` + this data (`TutorModelInput`).

```json
{
  "learner": { "...": "see Profile" },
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
| `kind` | what the helper should do |
| `question` | the user's own question |
| `lessonTitle` | lesson name |
| `task` | the task on screen (same fields as above) |
| `conversation` | the last messages of the helper conversation |

### OUTPUT

Same shape as `followUp`:

```json
{ "answer": "Look at the word for the food, not the drink: **蛋** means egg." }
```

| Field | Description |
|---|---|
| `answer` | the helper's answer as short Markdown in the native language |

---

## 5. ACTION `learn`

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

**To the AI:** system prompt `learnSystemPrompt` + this data (`LearnModelInput`).

```json
{
  "learner": { "...": "see Profile" },
  "count": 10,
  "alreadyLearned": [{ "...": "see Learned card" }],
  "encounters": [{ "...": "see History entry" }]
}
```

| Field | Description |
|---|---|
| `learner` | the profile without empty fields |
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

## 6. ACTION `translate`

**What it does:** translates typed text or 1–5 photos and gives tips for the chosen help mode.

### INPUT

**From the app** (`TranslateRequest`):

```json
{
  "action": "translate",
  "input": { "images": ["<user id>/<photo id>.jpg"] },
  "help": { "mode": "Recommend for me", "instruction": null },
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
| `help.mode` | `Auto`, `Just translate`, `What should I do?`, `Recommend for me`, `Help me say it`, `Custom prompt` |
| `help.instruction` | the user's own instruction, only for `Custom prompt` |
| `languages.from` | language of the text, or `Detect` |
| `languages.to` | language of the translation |
| `profile` | see Profile |
| `context.localTime` | the user's local date and time |

**To the AI** (one call per photo, or one call for the text): system prompt `translateSystemPrompt` + this data (`TranslateModelInput`) + the photo.

```json
{
  "languagePair": { "from": "Chinese (Traditional)", "to": "English" },
  "helpMode": "Recommend for me",
  "customInstruction": null,
  "text": null,
  "photoCount": 1,
  "learner": { "...": "see Profile" },
  "context": { "localTime": "Friday, 23 Oct 2026, 08:15" }
}
```

| Field | Description |
|---|---|
| `languagePair` | `from` = language of the text, `to` = language of the translation |
| `helpMode` | help mode |
| `customInstruction` | the user's own instruction, only for `Custom prompt` |
| `text` | the text to translate (missing with a photo) |
| `photoCount` | 1 when a photo is attached (missing with text) |
| `learner` | the profile without empty fields |
| `context.localTime` | the user's local date and time |

**To the AI, second call** (only with 2 or more photos): system prompt `summarySystemPrompt` + this data (`SummaryModelInput`). It writes one title and one set of tips for all photos.

```json
{
  "helpMode": "Recommend for me",
  "customInstruction": null,
  "photos": [{ "original": "…", "translation": "…", "title": "…", "situation": "…", "whatToDo": "…" }],
  "learner": { "...": "see Profile" },
  "context": { "localTime": "…" }
}
```

| Field | Description |
|---|---|
| `helpMode` | help mode |
| `customInstruction` | the user's own instruction, only for `Custom prompt` |
| `photos` | the result of the first call for each photo |
| `learner` | the profile without empty fields |
| `context.localTime` | the user's local date and time |

### OUTPUT

`TranslationResult`:

```json
{
  "title": "Breakfast menu prices",
  "situation": "menu",
  "pages": [
    {
      "original": "| 品項 | 價格 |\n| --- | --- |\n| 蛋餅 | 35 |",
      "translation": "| Item | Price |\n| --- | --- |\n| Egg crêpe | 35 |"
    }
  ],
  "whatToDo": "- ✅ **蛋餅** – no meat"
}
```

| Field | Description |
|---|---|
| `title` | name of the encounter |
| `situation` | type of situation (menu, sign, machine…) |
| `pages[]` | one page per photo (one page for text) |
| `pages[].original` | the original text as Markdown |
| `pages[].translation` | the full translation, same structure as `original` |
| `whatToDo` | tips for the chosen help mode as Markdown, can be empty |

---

## 7. ACTION `followUp`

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
| `question` | the user's question |
| `image` | a photo attached to the question, as a path in the user's photo storage (optional) |
| `encounter.languages` | language pair of the translation |
| `encounter.title` | name of the encounter |
| `encounter.situation` | type of situation |
| `encounter.pages[]` | the original and the translation of each page |
| `encounter.whatToDo` | the tips |
| `encounter.messages` | earlier questions (`user`) and answers (`ai`) |
| `profile` | see Profile |

**To the AI:** system prompt `followUpSystemPrompt` + this data (`FollowUpModelInput`) + the photo, if there is one.

```json
{
  "learner": { "...": "see Profile" },
  "encounter": { "languages": {}, "title": "…", "situation": "…", "pages": [{ "original": "…", "translation": "…" }], "whatToDo": "…" },
  "conversation": [{ "role": "user", "text": "…" }, { "role": "ai", "text": "…" }],
  "question": "Is the egg crêpe vegetarian?",
  "photoAttached": null
}
```

| Field | Description |
|---|---|
| `learner` | the profile without empty fields |
| `encounter` | the translation the question is about (without `messages`) |
| `conversation` | earlier questions and answers (text only) |
| `question` | the user's question |
| `photoAttached` | `true` when a photo is attached |

### OUTPUT

`FollowUpResult`:

```json
{ "answer": "Usually yes, but some shops fry it in lard. Ask: **請問蛋餅是素的嗎？** (qǐngwèn dànbǐng shì sù de ma?)" }
```

| Field | Description |
|---|---|
| `answer` | the answer as short Markdown in the native language |

---

# TALK

## 8. ACTION `interpret`

**What it does:** Talk mode. Translates one spoken line for the other person in the conversation.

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

**To the AI:** system prompt `interpretSystemPrompt` + this data (`InterpretModelInput`).

```json
{
  "learner": { "...": "see Profile" },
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

---

# PROFILE

## 9. `DELETE /api/account`

**What it does:** deletes the signed-in user's photos and account (no AI).

### INPUT

No body. The user comes from the sign-in session.

### OUTPUT

```json
{ "deleted": true }
```

| Field | Description |
|---|---|
| `deleted` | `true` when the account was deleted |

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
  "feedback": "Keep explanations short",
  "dailyGoal": "10"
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
| `dailyGoal` | cards to practise per day |

## Learned card (`LearnedCard`)

Used in `learned` / `alreadyLearned` / `reviewWords`.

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

## Lesson word (`LessonWord`)

| Field | Description |
|---|---|
| `target` | word or phrase in the learning language |
| `meaning` | meaning in the native language |
| `pronunciation` | how to say it |
| `example` | a short example sentence in the learning language |
| `exampleMeaning` | the example in the native language |
