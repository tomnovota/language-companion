# Data files (fill in during the sessions; no names, IDs only)

- `participants.csv`: one row per participant. `combo` = 1–4 from protocol.md; `first_tool` = LC or ChatGPT; `lc_set` = A or B (the set used with LC); background answers as in questionnaire.md; `chatgpt_model` = the model the ChatGPT app showed.
- `tasks.csv`: one row per participant × task. `session` 1 or 2; `tool` LC or ChatGPT; `set` A or B; `task` menu, doc or practice; `seconds` from start to final answer; `messages` requests to the AI (see protocol.md); `timed_out` 0/1; `score` 0–3 from answer_key.md (empty for practice); `facilitator_help` 0/1; `notes` short free text (no personal data).
- `questionnaire.csv`: long format. `tool` LC or ChatGPT for the per-tool items (sus1…sus10, tlx_*, c_*), `final` for pref (LC / ChatGPT / none) and pref_why.
- `quiz.csv`: one row per participant × quiz item. `set` A or B; `item` 1–8; `correct` 0/1 ("I don't know" = 0).

Example rows:

```
participants.csv  P1,1,LC,A,23-27,4,a few characters,daily,weekly,GPT-5.x
tasks.csv         P1,1,LC,A,menu,142,2,0,3,0,changed prompt mode once
questionnaire.csv P1,LC,sus1,4
quiz.csv          P1,A,1,1
```
