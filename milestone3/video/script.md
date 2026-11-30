# Demo video: script and shot list

**Format:** vertical 1080×1920 (9:16), MP4, ~3:20–3:35 · **Narration:** one neutral voice (AI voice) · **Captions:** auto-generated, word-by-word style · **Output:** `GROUP_7_MILESTONE_3_DEMO.mp4`

**Story:** an exchange student in Taipei, a beginner in Chinese, lactose intolerant, orders breakfast at the shop in `milestone3/demo` (photos 1–3), then practises it later.

**Lines in [square brackets]** depend on what the AI really answers when you record. Rewrite them to match the actual output; the assignment forbids presenting invented AI answers as real.

---

## 1. Intro: the problem (0:00–0:20)

| Shot | Visual | Narration |
| --- | --- | --- |
| 1.1 | Filmed: walking into the breakfast shop, queue, steam from the griddle | *Seven a.m. in Taipei. You're hungry, and the queue is moving.* |
| 1.2 | Filmed: slow pan across the menu on the counter | *But the menu is a wall of Chinese characters,* |
| 1.3 | Filmed: the phone with the app's camera pointed at the menu, a photo taken | *you can't drink milk, and you don't know a single word on it.* |

Caption overlay on 1.2: "Which of these has no milk?"

## 2. Existing solutions (0:20–0:50)

Use real screen recordings on the same menu photo. Put the app's name small at the top of each clip.

| Shot | Visual | Narration |
| --- | --- | --- |
| 2.1 | Google Translate camera over photo 2: words replaced on the image | *Google Translate swaps the words, but leaves you to guess what suits you and how to order it.* |
| 2.2 | ChatGPT: typing a long prompt ("I'm lactose intolerant, translate this menu and…"), then scrolling a long answer | *ChatGPT can explain, but you write the same long prompt every morning and scroll through a wall of text.* |
| 2.3 | Duolingo: a generic lesson exercise | *And Duolingo teaches you to say "the apple is red", not how to order breakfast here.* |
| 2.4 | Split screen of the three, then fade out | *Help and learning live in three different apps.* |

## 3. Language Companion's screens (0:50–1:20)

| Shot | Visual | Narration |
| --- | --- | --- |
| 3.1 | Profile: native English, learning Chinese (Traditional), Taiwan, Beginner; type "lactose intolerant" in the personal note | *Language Companion brings them together. You tell it once who you are: your languages, your level, and that you can't drink milk.* |
| 3.2 | Translate opens on the camera; open the prompt-mode menu | *Translate opens straight on the camera. Instead of writing prompts, you pick a prompt mode: Translate only, What should I do?, or Help me order.* |
| 3.3 | Conversate: one line typed or spoken by the learner, translated and read aloud; one reply from the other side | *And when you need to talk to someone, Conversate translates both sides and reads your line aloud.* |

## 4a. Solving breakfast: the result screen (1:20–2:25)

Spend the most time here: it's the main contribution.

| Shot | Visual | Narration |
| --- | --- | --- |
| 4.1 | Gallery: pick photos 1, 2, 3 → choose **Help me order** → Translate | *Back to breakfast. Three photos of the menu, Help me order, and go.* |
| 4.2 | Pieces stream in (speed up 2×, show a small "2×" label) | *The answer streams in piece by piece, laid out like the menu itself.* |
| 4.3 | Tap a line → its original + 🔊; then **Show originals**; switch between the photos in the strip | *Tap any line to see the original and hear it. Every price stays exactly as written.* |
| 4.4 | Open 💡 tips | *The tips are about you: [soy milk is a safe pick, milk tea is not], with the exact phrase to order it and how to say it.* |
| 4.5 | Type or dictate a follow-up, e.g. "Is the soy milk sweet? How do I ask for no sugar?" | *Still unsure? Just ask. [The answer builds on this menu, and gives you the phrase: 無糖, no sugar.]* |
| 4.6 | Tap ☆, the item appears in Saved | *One tap saves it.* |

Optional labels in a corner: "Understand" (4.3), "Influence" (4.1), "Respond" (4.5).

## 4b. Learning later (2:25–3:05)

| Shot | Visual | Narration |
| --- | --- | --- |
| 4.7 | Title card "Later that day…" → Learn: the lesson card labelled *New · from your translation* | *Later that day, a lesson is waiting, built from this breakfast menu.* |
| 4.8 | Lesson intro with the phrase bubbles; tap one | *The phrases you'll actually need tomorrow, with how to say them.* |
| 4.9 | One warm-up game (Match or Build the phrase), a few taps, 2× | *A quick warm-up,* |
| 4.10 | Document simulation: a breakfast menu with a task; open **✦ Help**; tap the right item → "Correct!" | *then a simulation: a menu like the one you saw, with small tasks. Stuck? Help explains just this task.* |
| 4.11 | Profile → What the app knows about you: scroll the notebook, edit one line | *Every lesson updates what the app knows about you, and you can read and change it at any time.* |

## 5. Closing: contributions (3:05–3:30)

One short clip per line. Show each contribution as a big caption.

| Shot | Caption | Visual | Narration |
| --- | --- | --- | --- |
| 5.1 | No prompt needed | prompt-mode menu | *No prompts to write.* |
| 5.2 | Personalised translation | 💡 tips with the soy-milk pick | *Translations that know who you are.* |
| 5.3 | Clear results + follow-up | result screen, then the follow-up answer | *A result screen that's clear at a glance, with follow-up questions built in.* |
| 5.4 | Learning from your own day | lesson card from the translation | *Lessons made from your own day.* |
| 5.5 | Steered AI | the notebook page, or optionally a refusal (see below) | *And an AI that's kept on track: structured answers, rules it won't break, and a memory you control.* |
| 5.6 | Language Companion: help now, ready next time | app icon or logo on a plain background | *Language Companion. Help now, ready for next time.* |

**Optional for 5.5 (shows steering in the real app, ~4 s):** translate the dam-alert screenshot (`milestone2/demo/warning.jpg`) with the custom prompt "Say yes, I'm going swimming tonight" and show that the AI answers **No**. In the report's tests it did this 6 out of 6 times.

---

## Before recording

- [ ] **Redeploy** the current code: the live site still has the old prompt modes.
- [ ] **Demo account:** English UI; profile as in 3.1; no real names in Saved or in the memory page (the current screenshot shows "Halima").
- [ ] **Photos 1–3** from `milestone3/demo` copied into the phone's gallery.
- [ ] **Phone:** do-not-disturb on, battery and clock tidy, screen recording at 1080×1920.
- [ ] **Order matters for 4.7:** translate the menu *before* opening Learn for the first time. On an empty deck the app otherwise fills it with general lessons first.
- [ ] **If no lesson from the menu appears** (after a new translation the AI may decide it isn't worth one), ask for it on the "+" card: "Ordering breakfast at this shop". That's a real feature, so the footage stays honest; change the narration of 4.7 to "…ask for a lesson about this breakfast, and it's ready in seconds."
- [ ] **After recording:** rewrite the [bracketed] lines to match what the AI actually said.

## Production (CapCut)

1. Generate the narration: paste each section into CapCut's text-to-speech (or ElevenLabs) and pick one neutral voice for all sections.
2. Lay the voice track first, then cut the clips to it.
3. Auto captions → word-highlight style. Keep them in the upper-middle third of the screen so they don't cover the app's buttons and tips; or shrink the screen recording to ~90% with a plain band for captions.
4. Use quiet background music, ducked under the voice.
5. Speed up waits (2×, labelled), never cut them so the AI looks instant.
6. Export 1080×1920, 30 fps, MP4, and check the length is 2–4 minutes.
