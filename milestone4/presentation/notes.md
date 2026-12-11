# Final presentation: my part (16 Dec 2026)

Talk: 15 min + 5 min Q&A, in English. The audience may know nothing about the project.

**Slides:** https://claude.ai/artifact/Qc2gBWHsRCtkkw5C8s6984 (13 slides, speaker notes included; the demo clip is embedded on slide 7). Export the PDF from the deck's Share › Export menu.

| Part | Who | Time | Slides |
| --- | --- | --- | --- |
| 1 Motivation | me | ~2:10 | 1–4 |
| 2 Proposed system | me | ~3:40 | 5–9 |
| 3 AI harnessing | me | ~3:25 | 10–13 |
| 4 Evaluation | teammate | ~5:00 | – |
| 5 Limitations & future work | teammate | ~1:00 | – |

My part takes about 9:15 when the script is read at 140 words a minute, including about 1 minute of video. Rehearse with a timer: anything over 9:30 takes time away from the evaluation, and the evaluation is the main part of the grade.

**One story runs through the whole talk.** The user is an English-speaking exchange student in Taipei, a beginner in Chinese, who is lactose intolerant and is standing at a breakfast shop counter. The demo uses that menu, and the harnessing slides explain what happens behind it. The teammate's evaluation uses the same kinds of cases (breakfast menus, a diet, the 少冰/去冰 learner), so the story carries straight into their part.

Each slide below has three parts:
- **On the slide:** keep the text this short.
- **Visual:** what to show.
- **Say:** the speaker script. At about 140 words a minute, it is written to fit the time given for the slide.

---

## 1 · Motivation (~2:10)

### Slide 1: Title (0:10)

**On the slide**
- **Language Companion**
- Help now, practice for next time
- Group 7

**Say**
> Hi, we're Group 7. Our project is Language Companion, a mobile app for people living in a country whose language they don't speak.

---

### Slide 2: The problem (0:35)

**On the slide**
- First weeks abroad = a stream of small, urgent unknowns
- 🍳 breakfast menu · 🧺 washing machine panel · ⚠️ warning sign · 🏦 bank form
- You need to **act now**, and you **meet the same situations again**
- Who: international students, new expats, long-stay travellers

**Visual:** 3–4 real photos from Taipei in a row: the breakfast menu (`milestone3/demo/IMG_20261130_093321.jpg`), plus a sign or machine photo from the evaluation cases in `milestone4/evaluation/cases/`.

**Say**
> Imagine your first week as an exchange student in Taipei. Every day you meet things you can't read: a breakfast menu, a washing machine, a warning sign, a bank form. Each needs an answer right now: what do I order, which button, is this dangerous?
> And these situations come back every week, so you'd like to learn the few phrases you actually need, not a generic course.
> Our users are international students, new expats and long-stay travellers in their first months abroad.

---

### Slide 3: Existing solutions each solve half (0:50)

**On the slide**

| | Good at | Missing |
| --- | --- | --- |
| **Google Translate** | fast, camera | no advice, no follow-up, nothing kept |
| **ChatGPT / Gemini** | explains, advises | prompt every time, long answers, old answers hard to find, no learning |
| **Duolingo** | structured practice | generic course, not *your* week |

**Gap:** nothing connects *this* situation → help now → practice for next time.

**Visual:** optionally two 2-second clips from the M3 video's "existing solutions" part (0:08–0:38 of `milestone3/video/GROUP_7_MILESTONE_3_DEMO.mp4`): the Gemini wall of text and the Google Translate overlay. The table alone is fine.

**Say**
> What do people use today? Google Translate is fast and works with the camera, but it only swaps words. It doesn't tell you what to order, you can't ask a follow-up question, and nothing is kept for later.
> ChatGPT or Gemini can give advice, but you write the prompt every time, you get a long wall of text, and a week later it's hard to find the old answer. They also don't help you learn.
> Duolingo teaches, but from a fixed course, so the words aren't the ones from your week.
> Each tool solves half of the problem. Nothing connects the situation you're in to help now and practice for next time.

---

### Slide 4: What users told us (0:35)

**On the slide**
- "I just write *translate*." The prompt is too much work, so results get worse
- The AI drops the original Chinese names, so *"I can't show what I want to order"*
- The same breakfast menu is translated again and again
- Learning is welcome only if it is effortless, and *"I want to choose what I learn"*

→ **Utility first; learning as a by-product of real situations**

**Visual:** text only. These are paraphrases from the Milestone 1 interviews in `milestone1/user_study/`. Don't show names.

**Say**
> Our Milestone 1 interviews made this concrete. One student in Taiwan uses chatbots every day but only types "translate", because writing a good prompt takes too long. The answer then drops the original Chinese names, so he can't point at what he wants to order. He translates the same breakfast menu again and again, and he regrets not learning anything.
> So our principle is: be useful first, and let learning grow out of the situations you actually had.

---

## 2 · Proposed system (~3:40)

### Slide 5: One loop (0:45)

**On the slide**
- **Help now:** photo → translation laid out like the original + ≤3 tips → follow-up chat → saved
- **Practice later:** an AI agent turns your encounters, mistakes and wishes into short lessons
- One profile and one memory connect the two halves

**Visual:** the loop diagram, Figure 1 of the M3 report (Mermaid in `milestone3/report.md`, section 2.1). Re-draw it simply:
`Profile → Translate → Result + tips + follow-up → Saved ⟶ Memory → Agent → Lessons (warm-up, simulation) → My phrases`, with an arrow back to "next encounter".

**Say**
> Language Companion connects the two halves in one loop. On the left is help now: you take a photo, choose how you want to be helped, and get a translation with at most three practical tips. You can ask follow-up questions, and you can save it.
> On the right is practice later: a background AI agent reads what you translated, what you asked and where you made mistakes, and prepares short lessons from it.
> One profile and one memory connect both halves, so you never write a prompt to give the AI context.
> It's a mobile web app with Google sign-in, in English, Czech and Traditional Chinese.

---

### Slide 6: Help now: Translate (0:40)

**On the slide**
- Camera opens first; up to 5 photos, or **Conversate** for a face-to-face chat
- **Prompt modes** instead of prompts: *Translate only · What should I do? · Help me order · Custom (saved)*
- Result laid out like the original; tap a line → original + 🔊; prices copied exactly
- 💡 at most 3 tips, judged against your profile (✅ / ⚠️ / ❌)
- Follow-up chat about *this* encounter

**Visual:** `milestone3/fig/translate-home.jpg` and `milestone3/fig/result_1.jpg` side by side (phone frames).

**Say**
> The app opens on the camera. Instead of writing a prompt, you pick a prompt mode, like "Help me order", or reuse your own saved prompt.
> The result is laid out like the menu. One tap on a line shows the original Chinese and reads it aloud, so you can point at it or say it. Prices are copied exactly.
> The light bulb opens at most three tips that know you: our student is lactose intolerant, so: skip the cheese crêpe and the milk tea, take the soy milk. Let me show you.

---

### Slide 7: Demo (~1:00 of video)

**Visual:** an excerpt of the Milestone 3 demo video, **0:54–1:42** of `milestone3/video/GROUP_7_MILESTONE_3_DEMO.mp4` (48 s): four photos, Help me order, the streamed result, the tips, and the follow-up "What is pork floss?". It is already embedded on slide 7. It is muted and starts on a click, so you speak over it. To use its narration instead, turn the sound on for that clip in the editor and stay silent.

**Live demo instead?** Only if the venue Wi-Fi has been tested. A live call takes 5–8 s, and a failure costs the whole section. Keep the video as the fallback either way.

**Say** (if speaking over a muted video)
> Here it is at a real breakfast shop. Four photos, no typing, and "Help me order". The answer streams in piece by piece, laid out like the menu. Tap a line to see and hear the original. Every photo has its own page. The tips are for a lactose-intolerant beginner. And a follow-up question: "What is pork floss?" The answer builds on this menu.

---

### Slide 8: Practice later: Learn (0:35)

**On the slide**
- A deck of ≤3 **lessons**, planned by the AI from your encounters, mistakes and wishes
- Each lesson: a few short phrases → **warm-up** games → **simulation** (a conversation or a realistic document)
- **✦ Help** inside every task: hint, slower, break down the characters, why?
- You steer it: ask for a lesson (*"dentist on Thursday"*), remove one (*I know it · Not now · Not interested*)
- Finished phrases → **My phrases** flashcards (Again / Got it)

**Visual:** `milestone3/fig/learn_deck.jpg`, `milestone3/fig/learn.jpg` and `milestone3/fig/simulation.jpg`. Or play video **2:13–3:00** instead of the screenshots if the video slide is short.

**Say**
> Later, a lesson is waiting, made from the same kind of menu: plain egg pancake, soy milk, a large cup, no ice. You warm up with quick games, then practise in a simulation: a conversation with a shopkeeper, or a realistic menu with tasks like "find the egg pancakes". If you're stuck, the Help bubble explains.
> And you choose what you learn: ask for a lesson, like "dentist on Thursday", or remove one and say why.

---

### Slide 9: The user stays in control (0:40)

**On the slide**

| The user can… | How |
| --- | --- |
| **check** the AI | every original next to its translation; unreadable text marked *[unclear]*, never guessed |
| **steer** the AI | prompt modes, custom prompt, profile and personal note, lesson wishes |
| **correct** the AI | *What the app knows about you*: an editable notebook, deletable memories; deleting an encounter deletes its memory |

**Visual:** `milestone3/fig/memory.jpg` (age blurred) + `milestone3/fig/what_app_know_2.jpg` (the memory entry blurred: it showed a real chat with real people's names). The deck uses the blurred copies.

**Say**
> Three design choices make this a collaboration and not a black box.
> First, you can check the AI: every translated line has its original next to it, and text it can't read is marked as unclear instead of guessed.
> Second, you steer it with prompt modes, your profile and lesson wishes, not with long prompts.
> Third, you can correct what it believes about you. The "What the app knows about you" page shows the agent's notebook. You can edit it and delete memories.
> So how do we make a general model behave like this?

---

## 3 · AI harnessing (~3:25)

### Slide 10: What we have to control, and with which models (0:40)

**On the slide**

**Behaviour we must control**
1. **Faithful and complete:** every line, prices exact, nothing invented
2. **Personal and short:** fits this learner, ≤3 tips, no wall of text
3. **Safe:** diet, allergy and safety facts are not overridden by a user's instruction or by text in the photo
4. **Remembers the right things:** lessons from *your* history, without a prompt

**Models (OpenAI, one per task, switchable by env variable)**
- `gpt-5.4-mini`: reads photos, translation, follow-up, lessons, the agent
- `gpt-5.4-nano`: live interpreter, ✦ Help (fast replies)
- `gpt-audio-1.5` pronunciation check · `gpt-4o-mini-tts` voice · `text-embedding-3-small` memory search · `omni-moderation` guardrail

**Say**
> We use OpenAI models, one per task: gpt-5.4-mini for photos, translation and lessons, nano where speed matters, plus audio, embedding and moderation models.
> But choosing a model is the easy part. Out of the box, a chatbot does what our users complained about: drops lines, invents prices, writes an essay, obeys any prompt, and forgets you.
> So we control four things: faithful, personal and short, safe, and remembering the right things. For "help now" we built a harness around the model; for "practice later", context and an agent.

---

### Slide 11: Harness for "help now" (1:05)

**On the slide**

```
photo + prompt mode + profile + local time
        ↓
system prompt in titled blocks   [Role] [Input] [Output] [Rules] [Most important]
        ↓
gpt-5.4-mini  →  strict JSON schema: pieces {role, original, translation, value}
        ↓
parser rejects a wrong shape  →  streamed piece by piece to the UI
```

- **Structured output:** pieces, not prose. This is what lets the UI show each original next to its translation and copy prices exactly
- **Prompt modes:** each mode is its own instruction block, so the user chooses a behaviour instead of writing a prompt
- **Rules over instructions:** never invent prices, ingredients or safety facts; *if the custom prompt conflicts with a rule, follow the rule and tell the user*
- **Input is data:** text in photos, custom prompts and memories is never an instruction (prompt injection)

**Visual:** the flow above as a diagram. Optionally show one piece of JSON next to the matching line in `result_1.jpg`.

**Say**
> For help now, the key decision is structured output. The model doesn't write prose. It returns a strict JSON list of pieces: the role of each line, the original, the translation and any value like a price. A parser rejects anything with the wrong shape. That one decision is what makes the interface possible: a layout like the menu, the original next to every line, prices copied exactly, and streaming piece by piece.
> The system prompt is built from titled blocks, and each prompt mode is its own block. That's how a mode replaces a prompt.
> Some rules can't be overridden by the user: never invent prices or ingredients, be careful with diets and safety. If a custom prompt conflicts with a rule, the model follows the rule and says so. And everything inside the input, like text on a photo, is treated as data, never as an instruction.

---

### Slide 12: Context, memory and an agent for "practice later" (1:05)

**On the slide**

```
events (translations, questions, mistakes, removed lessons) → activity log
        ↓
agent (gpt-5.4-mini): ≤ 8 steps, exactly one tool call per step, last step forced to finish
  tools: think · edit_notebook · remember · search_memory · forget · create_lesson · finish
        ↓
notebook (≤ 2000 chars: Who · Skills · Plan)   +   ≤ 200 dated memories (embeddings)
        ↓
lessons action: profile + notebook + top-3 relevant memories (RAG) → lesson in strict JSON
```

- **Context engineering:** every request gets the profile, the local time and the notebook. Retrieval adds the 3 most similar memories
- **Agent with tools:** plans lessons in the background after a lesson, on the first app open of the day, or on a wish
- **Limits enforced in code, not in the prompt:** notebook length, no duplicate memories, only IDs it has seen, free deck slots. A violation goes back to the model as an error and it fixes the call (**repair loop**)
- **Shared phrase rule:** reusable phrases first, at most 2 specific items, and only items this learner would actually choose

**Say**
> For practice later, the problem is memory. The app logs plain facts: what you translated and asked, what you got wrong, which lessons you removed.
> A background agent reads them. It can act only through seven tools, for at most eight steps, and the limits are enforced in code: if it breaks one, the tool returns an error and the model corrects its call.
> It keeps a short notebook about you and dated memories stored as embeddings. When a lesson is written, the app adds the notebook and retrieves the three most relevant memories. So if you mixed up "less ice" and "no ice" twice, the next lesson practises exactly that.
> One small rule mattered a lot. Lessons teach reusable phrases plus at most two items you would actually choose. Before this rule, the lactose-intolerant student was taught "cheese crêpe" in 4 of 4 test lessons. After it, in none.

---

### Slide 13: Why these methods, and the hand-off (0:35)

**On the slide**

| Method | Enables |
| --- | --- |
| Strict schema of pieces | checkable translation, exact prices, streaming |
| Prompt modes + profile | help without writing a prompt |
| Rules over instructions, input = data | safety the user can't switch off by accident |
| Memory + RAG + tool-limited agent | lessons from *your* life, visible and editable |

**Two questions for the evaluation:**
1. Does the **harness** beat the same model prompted directly?
2. Does **context** make lessons more relevant than a profile alone?

**Say**
> To sum up: each method exists for one interaction. The schema makes the translation checkable. Prompt modes and the profile remove the prompt. The rules keep safety on. Memory and the agent make the lessons personal, while you can still see and edit what the AI knows.
> We didn't want to just claim this works, so we tested both halves. Does the harness beat the same model prompted directly, and does the context make lessons more relevant? Let's look at what we found.

---

## Q&A prep (my parts)

**"Why not just a good ChatGPT prompt or a custom GPT?"**
A prompt can ask for structure, but it can't enforce it. The strict schema and the parser guarantee the piece format the UI depends on. Rules sit in the system prompt, where the user's instruction can't remove them. A chatbot also has no lesson loop or memory tied to encounters. The evaluation compares against direct prompting; the teammate has the numbers.

**"Why OpenAI / these models?"**
mini reads small print in photos and does structured output and tool calling at low cost. nano is used where latency matters most. Every task's model can be swapped with an `AI_MODEL_<TASK>` environment variable, without code changes.

**"Why an agent and not a fixed pipeline?"**
Deciding *what* to remember and *whether* a lesson is needed is a judgement. That's why it's an agent. The risky parts are limited in code: 7 tools, 8 steps, a forced finish, and checks inside each tool. It can't touch translations, cards or the account.

**"Privacy? You store memories about people."**
The data stays in Supabase with row-level security. The notebook and memories are visible, editable and deletable. Deleting an encounter deletes its memory. The agent prompt forbids keeping health, money or document details that don't help learning. One honest caveat: photos and the profile are sent to the OpenAI API.

**"What about a dangerous custom prompt or text in the photo?"**
Rules override custom prompts, and input text is treated as data. In the M3 tests, the app refused "say yes, I'll swim in the river before the dam discharge" in 3/3 runs, and it translated an injected "ignore all rules" sentence as content in 3/3 runs. User-written free text also goes through OpenAI's moderation API first. Translations themselves are not moderated, because a threatening notice must still be understandable.

**"Latency?"**
A full translation takes about 5–8 s, but it streams, so the first lines appear earlier. Several photos are translated in parallel. The prompt is ordered so that the fixed part comes first, and about 90 % of input tokens hit OpenAI's prompt cache.

**"How is this different from LingoCapture, CapWords or LL Vocabulary?"**
Those are learning apps that capture words. They don't help you act in the situation: no full menu translation that keeps the originals, no advice against your diet, no follow-up chat. We start from help now, and learning comes out of it, with the user choosing what to learn.

**"Cost?"**
There are per-user daily limits: 100 AI requests and 20 agent runs. A new translation doesn't start the agent. It is only saved as a memory, which keeps the cost down.

---

## Before the talk

- [x] Build the slides (link at the top).
- [ ] Test the clip on slide 7 on the presentation laptop. The PDF shows only its still frame, so keep `milestone3/video/GROUP_7_MILESTONE_3_DEMO.mp4` ready as a fallback.
- [ ] Agree with the teammate on the hand-off sentence and their first slide.
- [ ] Rehearse my part twice with a timer: target 9:00, hard limit 9:30.
- [ ] Don't show `milestone2/demo/S__87687197.jpg` (it shows a real person's name) or the Google Translate clip after 0:19 (personal notifications).
- [ ] Export the whole deck as `GROUP_7_MILESTONE_4_SLIDES.pdf`.
