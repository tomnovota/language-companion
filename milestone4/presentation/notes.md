# Final presentation: outline (15 min + 5 min Q&A, 16 Dec 2026)

Audience: classmates and course staff, some without prior knowledge of the project.

| # | Slide | Time | Content and material |
| --- | --- | --- | --- |
| 1 | Title | 0:15 | Language Companion — help now, be ready next time. Group 7. |
| 2 | The problem | 1:00 | A newcomer in front of a menu / form / alert. Quotes from M1 interviews: rewrite the same prompt, long answers, can't find old answers, Duolingo "is not my life". |
| 3 | Existing tools | 0:45 | Google Translate (fast, no advice), ChatGPT (advice, but prompting + unverifiable), Duolingo / LL Vocabulary (learning not from your life). |
| 4 | Our idea | 0:30 | The loop figure (M3 Figure 1): help now → memory → practise later. |
| 5–7 | System demo | 3:30 | 60–90 s excerpt from the M3 video (menu photo → scene card → tips → follow-up; Learn deck → simulation), then 2 screenshots: piece view (original next to translation), "What the app knows about you". |
| 8 | AI harnessing | 1:30 | Prompt modes instead of prompts; strict schema = pieces with values; rules above user instructions; input = data. |
| 9 | Context and agent | 1:30 | Encounters + questions + notebook + embedding memories; agent with 7 tools and repair loop. |
| 10 | Tech eval A: design | 0:45 | 8 cases (photos), harness vs same model prompted directly, 3 runs, checklist + criteria, LLM judge with 2 passes. |
| 11 | Tech eval A: results | 1:15 | fig_translate.png. Price recall 0.71 vs 0.21, criteria 0.94 vs 0.83 — but harness exposes errors: T1 handwritten prices shifted (precision 0.93). Show the T1 example and the T6 "No." example. |
| 12 | Tech eval B: results | 1:00 | fig_lessons.png. Profile only → generic lessons (relevance 2.5) vs full 4.3; bank example without memory → noodle lesson. Failure: L6 "it hurts". |
| 13 | User study: design | 0:45 | Within-subjects LC vs ChatGPT, 6 participants, 2 counterbalanced task sets, measures. |
| 14 | User study: results | 1:30 | Paired plots + 2–3 quotes. (After the sessions.) |
| 15 | What we learned | 0:45 | Structure makes the model commit — that helps and exposes errors → verification in the UI. Personalisation comes from history, not the profile. |
| 16 | Limitations & future work | 0:45 | Small samples, team-written cases, LLM judge; next: confidence marking, region re-reading, field study. |

Rehearsal: two full run-throughs with a timer; each member presents one block; prepare Q&A answers on (a) why not a better baseline prompt, (b) judge reliability, (c) privacy of the memory, (d) cost per translation.
