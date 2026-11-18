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

## Future ideas

- **Mini-game priority in the learning settings:** besides switching a mini-game on or off, the user sets how often they want it (e.g. Less · Normal · More, or 1–3 dots on a game tile). Both the AI and the random pick follow it. A quick 👍 More / 👎 Less on the mini-game's intro screen could change the same setting in place.
- **Streak on the Learn screen:** next to "Your lessons", a small box counting the days in a row with a finished lesson (or a score instead). It can be turned on or off in the learning settings.
- **Translation only, for long texts:** when a long text such as a whole menu is translated, an optional view shows only the translation; tapping a word reveals it in the original language (its characters). It is a setting, or offered only for long texts.
