# Demo video: edit plan and narration

> **The finished video is built by a script:** `milestone3/video/GROUP_7_MILESTONE_3_DEMO.mp4` (3:16).
> The narration text is in `build/narration.py`, and the shots (cut points, holds, speeds) are in `SHOTS` in `build/build.py`.
> The plan below was the starting point; the build follows it with small changes, e.g. title cards for the gap and the solution.
>
> ```bash
> set -a; . src/.env.local; set +a; python3 milestone3/video/build/voice.py   # narration (only changed lines are regenerated)
> python3 milestone3/video/build/build.py                                      # video, ~1 min
> ```

**Format:** vertical 9:16, 1080×1920, 30 fps, MP4 · **Length:** ~3:15 (limit 2–4 min) · **Voice:** one neutral AI voice · **Captions:** auto, word-highlight · **Output:** `GROUP_7_MILESTONE_3_DEMO.mp4`

**Footage:** `milestone3/video/media/`. All times below are *source* times in that file (m:ss), checked on frame sheets. Fine-tune the cuts by ±1 s in the editor.

**Narration** is written for the footage as recorded: every AI answer it quotes is what the app or the other tool really showed. Speed: ~2.5 words per second, so each line fits its segment.

**Picture size:** the app clips are 864×1920 and the Gemini / Google Translate clips are 1220×2712, both 9:20, taller than 9:16. Fit every clip to the **height** of the 1080×1920 canvas, with a plain background (light grey-green, e.g. `#eef2ee`) in the side bands. Filling the width would crop off the top bar and the bottom tabs.

**Speed-ups:** label every speed-up with a small "2×" / "4×" tag in a corner, and never cut an AI wait so the answer looks instant.

---

## 1. Intro (0:00–0:08) · `intro.mp4`

| Source | Speed | On screen | Narration |
| --- | --- | --- | --- |
| 0:00–0:05 | 2× | walk in to the counter | *Breakfast in Taipei. The queue is moving fast…* |
| 0:05–0:09.4 | 1× | the menu on the counter | *…and the whole menu is in Chinese.* |

Caption overlay on the menu: **"What can I eat here?"**

## 2. Existing solutions (0:08–0:38)

Put the tool's name small at the top of each clip ("Gemini", "Google Translate").

### 2a. Gemini · `gemini.mp4` (~18 s)

| Source | Speed | On screen | Narration |
| --- | --- | --- | --- |
| 0:00–0:14 | 4× | typing the prompt | *A chatbot like Gemini can help, but first you write the prompt yourself,* |
| 0:14–0:36 | 4× | camera, one photo at a time, attaching | *add the photos one by one,* |
| 0:36–1:04 | 3× | the answer scrolls: tables, sections, tips at the very end | *and scroll through a long wall of text to find what's for you.* |

### 2b. Google Translate · `google translate.mp4` (~10 s)

**Stop at 0:19.** After that the notification shade shows personal data.

| Source | Speed | On screen | Narration |
| --- | --- | --- | --- |
| 0:00–0:12 | 2× | Lens over the menu, words replaced on the image | *Google Translate swaps the words on the photo,* |
| 0:12–0:19 | 1.5× | the "Translated" view: small, crowded labels | *but one photo at a time, cramped, and nothing is kept for later.* |

Then, over the last second, a caption: **"Help and learning live in different apps."**

## 3. Language Companion: your profile (0:38–0:48) · `settings.mp4`

| Source | Speed | On screen | Narration |
| --- | --- | --- | --- |
| 0:00–0:06 | 2× | welcome: native language → Continue | *Language Companion starts with you.* |
| 0:06–0:12 | 2× | learning Chinese (Traditional), Taiwan, Beginner | *Your languages, your level,* |
| 0:27–0:36 | 3× | Personal note: typing "lactose intolerant" | *and anything that matters, like being lactose intolerant.* |

Skip 0:12–0:27 (appearance and age). Optional: 0:39–0:42 "What the app knows about you" (empty notebook), 1×, keep for section 6.

## 4. Solving breakfast (0:48–1:45) · `translate.mp4` + `history.mp4`

The main part: give it the most time.

| Source | Speed | On screen | Narration |
| --- | --- | --- | --- |
| translate 0:00–0:15 | 3× | camera: four photos of the menu, the photo tray fills | *Back at the counter. Four photos, no typing.* |
| translate 0:15–0:19 | 1× | the prompt-mode menu → **Help me order** | *Instead of writing a prompt, pick a mode: Translate only, What should I do?, or Help me order.* |
| translate 0:19–0:30 | 2× | "Reading 4 photos…" | *(no narration, let the 2× label speak)* |
| translate 0:30–0:39 | 1× | result: sections like on the menu; tap a line → original + 🔊; Show originals | *The answer streams in laid out like the menu itself. Tap any line to see the original and hear it.* |
| translate 0:39–0:45 | 1× | switch between the photos in the strip | *Each photo keeps its own page, with every price as written.* |
| history 0:04–0:10 | 1× | 💡 tips: avoid 起司 cheese and 奶茶 milk tea; 豆漿 soy milk, 我要這個 | *And the tips are for you: skip the cheese and the milk tea, take the soy milk, and say 我要這個, "I want this one".* |
| translate 0:52–1:00 | 2× | typing the follow-up "What is pork floss?" | *Not sure what something is? Just ask.* |
| translate 1:00–1:07.6 | 1× (2× over "Thinking…") | the answer: pork floss is a shredded-pork topping, 肉鬆 | *The answer builds on this menu, in plain words.* |

Note: `translate.mp4` 0:48–0:52 shows a "New lesson: Ordering breakfast" pop-up. Keep it if it fits (*"…and a lesson is already on its way."*); otherwise it reappears in section 7.

## 5. Conversate (1:45–2:00) · `conversate.mp4` (max 15 s)

| Source | Speed | On screen | Narration |
| --- | --- | --- | --- |
| 0:00–0:12 | 2× | switch to Conversate; say "do you have restroom here" → 請問這裡有洗手間嗎? with pinyin and a tip | *Need to talk to someone? Conversate turns your words into a polite question, with how to say it.* |
| 0:18–0:27 | 2× | the reply 這裡沒有不好意思沒有 → "No, I'm sorry, there isn't one here." | *Their answer comes back in your language.* |

Skip 0:27–0:45 (the "Thank you" turn) to stay under 15 s.

## 6. Saved (2:00–2:13) · `history.mp4` (max 15 s)

| Source | Speed | On screen | Narration |
| --- | --- | --- | --- |
| 0:00–0:04 | 2× | Saved: the breakfast menu | *Everything is kept: the menus,* |
| 0:12–0:20 | 2× | the category sheet → new category "Restaurant" | *sorted your way,* |
| 0:24–0:27 | 1× | the saved conversation "Asking for directions" | *and the conversations too.* |

**Skip 0:20–0:23:** the "All" list shows two untitled translations from a bug that has since been fixed.

## 7. Learning later (2:13–3:00) · `lesson.mp4` (2:45 of footage → ~47 s)

| Source | Speed | On screen | Narration |
| --- | --- | --- | --- |
| 0:00–0:10 | 2× | Learn: the deck, flip to "Ordering breakfast" | *Later, a lesson is waiting, made from that same breakfast menu.* |
| 0:10–0:16 | 1× | lesson intro: 我要這個, 多少錢?, 豆漿, 蛋餅, 加蛋 | *Short, reusable phrases: I want this one, how much is it, soy milk, egg crêpe, add an egg.* |
| 0:24–0:54 | 4× | the Match warm-up | *A quick warm-up,* |
| 1:00–1:12 | 2× | the simulation opens: "You are at a breakfast shop in Taiwan…" and a menu like the real one | *then a breakfast shop to practise in: a menu like the one you saw,* |
| 1:24–1:40 | 2× | task: Find 豆漿 (soy milk) → "Correct!" | *with small tasks, like finding the soy milk,* |
| 2:00–2:28 | 3× | last task: an egg crêpe and soy milk within 60 NT$ → "Correct! Any egg crêpe plus soy milk fits the budget." | *or ordering a full breakfast on a budget.* |
| 2:30–2:45 | 2× | My phrases: the flashcards 我要這個 | *The phrases stay as cards, ready for the next time you're in the queue.* |

Skip 0:16–0:24 (game settings) and 1:40–2:00 (repeat tasks).

## 8. Closing: contributions (3:00–3:18) · the `end_*` images

One image per line, ~3 s each, with the contribution as a big caption. Slow zoom-in (Ken Burns) on each.

| Image | Caption | Narration |
| --- | --- | --- |
| `end_photo.jpg` | **No prompt needed** | *No prompts to write.* |
| `end_settings.jpg` | **Personalised translation** | *Translations that know who you are.* |
| freeze frame, `translate.mp4` 1:06 (follow-up answer) | **Clear results + follow-up** | *A result screen clear at a glance, with follow-up questions built in.* |
| `end_lesson.jpg` | **Lessons from your own day** | *Lessons made from what you really met.* |
| freeze frame, `settings.mp4` 0:40 ("What the app knows about you") | **Steered, transparent AI** | *And an AI kept on track, with a memory you can read and change.* |
| `end_food.jpg` | **Language Companion: help now, ready next time** | *Language Companion. Help now, ready for next time.* |

`end_conversate.jpg` and `end_history.jpg` are spare: use them as 1 s flashes between lines, or leave them out.

---

## Timing check

| Section | Length |
| --- | --- |
| 1 Intro | 0:08 |
| 2 Existing solutions | 0:30 |
| 3 Profile | 0:10 |
| 4 Solving breakfast | 0:57 |
| 5 Conversate | 0:15 |
| 6 Saved | 0:13 |
| 7 Learning | 0:47 |
| 8 Closing | 0:18 |
| **Total** | **~3:18** |

If it runs long, shorten 2a (Gemini) first, then 7.

## Production steps

1. Generate the narration in one neutral TTS voice: CapCut text-to-speech, or ElevenLabs for a more natural voice. One audio file per section makes re-timing easier.
2. Lay the voice track first, then cut the clips to it.
3. Auto captions in word-highlight style, placed in the upper third, so they don't cover the app's buttons and tips.
4. Add quiet background music, ducked under the voice. Mute the clips' own audio (screen-recorder noise), except maybe the street sound in the intro.
5. Export 1080×1920, 30 fps, MP4. Check the length is between 2 and 4 minutes.
