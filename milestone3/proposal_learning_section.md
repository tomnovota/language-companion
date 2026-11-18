# Learn Section Proposal (Pavel)


## Daily session (~5 min, one button)

### 1. Warm-up 

- A few short Duolingo-style exercises reviewing words the user met in their saved encounters.
- The AI selects and creates every exercise.
- It focuses on the words the user will need in today's situation, so it prepares them for the main section.

### 2. Main section: real-world simulation 

- A roleplay of the day's situation.
  - *Example:* the AI plays a bubble tea seller and asks questions; the user answers.
- The user chooses to answer by **speaking or writing**.
- At first, answer options are offered automatically. Later they appear only when the user is unsure and asks for them.

### 3. Ending

- **Second try:** the user answers the questions they got wrong again, so the session never ends on a failure.
- **Hand-out:** a short personal Markdown summary for today's situation (key phrases, what to say, what to expect). The user can save it and open it when the real situation happens.
- **Challenge:** one small real-world task, e.g. *"Today, try to order bubble tea without pointing."*

## Optional bonus: Episodes

- Short **daily or weekly episodes** for when the user doesn't want to practise actively, has their hands full, or just likes listening to podcasts.
- An episode is a short story of the user's own day or week in their **native language**, with some key words swapped for the language they are learning.
- Swapped words are highlighted; tapping one shows its meaning.
- A **play button** reads the episode aloud like a podcast.
- Episodes are separate from the daily session and don't count toward the daily goal.

## Learn screen (mockup)

```text
┌───────────────────────────────┐
│  Today · 5 min                │
│                               │
│  ☕ Breakfast shop             │
│  6 words from yesterday's     │
│  menu                         │
│                               │
│         [ ▶ Start ]           │
│        Something else         │
│ ───────────────────────────── │
│  🎧 Today's episode · 3 min   │
│  "Morning at the breakfast    │
│   stall"                      │
└───────────────────────────────┘
```

## Update: agreed with Tomáš (2026-11-17)

Two main parts stay: **Warm-up** (get to know or refresh words) and **Simulation** (practise a real situation). The ending and the hand-out come later.

### 0. Today's topic (intro before the warm-up)

- Every session has one topic built from an encounter, e.g. *"Ordering bubble tea"*.
- The intro shows the topic and, below it, a short animation introducing today's few new words.

### 1. Warm-up

- Duolingo-style exercises mixing **today's new words** with **older words** to review.
- New words get more introductory exercises (see it, hear it, match it).
- Known words get more testing exercises (fill in the gap in a sentence).
- The two kinds are mixed, not strictly separated.

### 2. Simulation (main part)

Practise the situation independently of the original translation. The AI picks the simulation type from **what the topic is about**, not from how the encounter was created:

| Type | When | How it looks |
|---|---|---|
| **Conversation** | communication (ordering, asking, small talk) | Chat UI: the AI plays the other person (e.g. bubble tea seller) and asks questions; the user answers. |
| **Document** | orientation (menu, dorm laundry machine, signs, forms) | A simulated document pinned at the top (rendered from Markdown); below it, questions and tasks: *"Tap the tea section"*, *"How much is a brown sugar bubble tea?"* |
| **Plain text** | everything else | Open question: probably covered by the two types above, no own UI yet. |

- How the user answers depends on their level: options to pick from at first, later writing or speaking. The AI suggests the mode.

## Simulation: answers by level (draft, 2026-11-18)

Built so far: the learner is dropped straight into the scene (no briefing), gets one small goal at a time, picks one of three answers, and the partner replies as in a chat. ✦ Help offers "What should I say?", "What does it mean?" and "Read it slowly". Who speaks first depends on the situation.

To make it work for complete beginners as well, every goal can be answered in four ways, from easy to hard (all four built from one AI output, so switching costs no waiting):

1. **Fill in the word:** the sentence is given, only the lesson word is missing (`請問，___在哪裡？` → 圖書館 / 校園 / 豆漿).
2. **Choose the sentence:** three sentences in the language being learned (what exists now).
3. **Build the sentence** from word tiles.
4. **Write or say it yourself**, with "I don't know" (needs an AI call per answer).

No picking in the native language: it does not practise anything.

- **Where a goal starts:** by the level in the profile, then one step up when its main word went right in the warm-up, one step down when it is new or went wrong; after a mistake the next goal is one step easier, after a clean one one step harder.
- **"I don't know"** always goes one step down and counts as "with help".
- **Content by level:** shorter, real-life answers for beginners (`大杯，謝謝。` is enough), goals about understanding what the partner said ("What did Wei tell you?"), an unexpected twist for advanced learners ("We have no large cups today.").
- **Understanding the partner by level:** translation shown at once, slow reading and pinyin for beginners; translation on tap and no pinyin for advanced learners.

## Future ideas

- **Mini-game priority in the learning settings:** besides switching a mini-game on or off, the user sets how often they want it (e.g. Less · Normal · More, or 1–3 dots on a game tile). Both the AI and the random pick follow it. A quick 👍 More / 👎 Less on the mini-game's intro screen could change the same setting in place.
- **Streak on the Learn screen:** next to "Your lessons", a small box counting the days in a row with a finished lesson (or a score instead). It can be turned on or off in the learning settings.
- **Translation only, for long texts:** when a long text such as a whole menu is translated, an optional view shows only the translation; tapping a word reveals it in the original language (its characters). It is a setting, or offered only for long texts.
- **A word database with scores:** today the AI picks the lesson words from the encounters and up to three review words from "My words" (marked Got it / Again); the results of the mini-games are not stored yet. Instead, every word the learner meets could get two numbers:
  - **importance** (set by the AI: how often it is needed in daily life and for this learner's stay), and
  - **memory strength** (computed: rises with right answers, falls with mistakes and with the time since it was last practised, as in spaced repetition such as Leitner or SM-2).

  The words to practise are then picked by plain maths, e.g. *priority = importance × (1 − chance of remembering it)*: a word gone wrong comes back sooner, a well-known one later. The AI only does what maths cannot: it rates importance, suggests new words from encounters, and right after sign-up adds a **starter set** of basic words the learner needs every day but may never "meet" in a translation (I, you, to be, want, have, where, how much, thank you, numbers), chosen from the profile (destination, level, reason).
  Needs: a words table in Supabase (with Tomáš), storing each answer of the mini-games and the simulation, and a small scoring function; the selection itself needs no AI and costs nothing per lesson.
