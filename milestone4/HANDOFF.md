# Milestone 4: status and to-do (as of 3 Dec 2026)

Everything below is in `milestone4/` on branch `milestone4`.

## Done

### Technical evaluation (`evaluation/`)
The scripts call the app's own server code from `src/`. Nothing in the app was changed for the evaluation. Each case was run 3 times with `gpt-5.4-mini`. An LLM judge (`gpt-5.5`) then scored every output twice.

**Part A (translate):** the app compared with the same model given one plain prompt, on 8 cases (6 photos and 2 text cases).

| | App | Plain prompt |
| --- | --- | --- |
| Share of items translated | 0.95 | 0.80 |
| Price recall | 0.71 | 0.21 |
| Price precision | 0.93 | 1.00 |
| Pass/fail checks met | 0.94 | 0.83 |
| Usefulness (1–5) | 3.96 | 3.50 |
| Seconds per answer | 6.2 | 4.4 |

The app failed on T1: it put the handwritten prices on the wrong rows in all 3 runs.

**Part B (lessons):** 6 made-up learners, with three versions of the context: everything, no memory, and the profile only.

| | Full context | No memory | Profile only |
| --- | --- | --- | --- |
| Relevance (1–5) | 4.3 | 3.9 | 2.5 |
| Expected needs covered | 0.91 | 0.65 | 0.25 |

- **The two judge passes agree** (κ 0.86–0.99). That only shows the judge is consistent with itself. The hand audit (below) checks whether it is right.
- **Where the results are:** tables and figures in `evaluation/analysis/out/`. Every raw output and every verdict is in `evaluation/results/`.
- **How to reproduce:** see `evaluation/README.md`. It also describes the supplement ZIP.

### Report draft (`evaluation/report.md`)
- The technical part is written with the real numbers.
- The user-study results, the discussion and the conclusion are still marked TODO.

### User study (`user_study/`), ready to run but no data yet
- **Design:** Language Companion vs ChatGPT. Each of the 6 participants uses both tools. The order of the tools and the two task sets are counterbalanced.
- **Documents:**
  - `protocol.md`: the facilitator script and the analysis plan
  - `consent.md`
  - `task_cards.md`
  - `answer_key.md`
  - `quiz.md`
  - `questionnaire.md`: SUS, NASA-TLX and our own questions
- **Materials** to print or show are in `materials/`.
- **Data:** empty CSV templates are in `data/`. `analysis.py` computes the statistics and figures. It has only been tested on dummy data.

### Presentation (`presentation/notes.md`)
- An outline of 16 slides for 15 minutes, with timings.
- The slides themselves are not made yet.

## Open decisions (decide before re-running anything)
None of these was discussed with the team. The baseline choice came from us. The cases, metrics and rubrics were proposed by Claude.

1. **Add a stronger baseline?** The assignment asks for "the strongest baseline". Ours is one plain user message.
   - Proposal: add the same model with a carefully written prompt but without our structured output.
   - This would show whether the gain comes from the structure or just from better instructions. It is recommended.
2. **Review the test cases and rubrics.** The cases are in `evaluation/cases/` and the scoring rubrics are in `evaluation/scripts/judge.ts`.
3. **Check the scope.** We evaluate translation and lessons only. The follow-up chat and the practice simulation are not covered.
4. **Report the lesson test's limit.** The same person wrote both the learners' memories and the needs we expect the lessons to cover. The report must say this openly.

After any change, re-run the scripts. Never edit numbers by hand. The commands are in `evaluation/README.md`.

## To do
| # | Task | By |
| --- | --- | --- |
| 1 | Have someone who reads Chinese check the prices in `evaluation/cases/translate_cases.json` and `user_study/answer_key.md`. They were read from the photos and nobody has checked them. | before the first session |
| 2 | Hand-audit the judge: fill in the blank columns of `evaluation/analysis/audit/audit_sheet.csv`, using `audit_outputs.md` | ~Dec 8 |
| 3 | Decide the open questions above. If anything changes, re-run the evaluation and `analysis/technical.py`. | ~Dec 6 |
| 4 | Recruit 6 participants (not from our group) and run the sessions as described in `protocol.md` | ~Dec 10 |
| 5 | Enter the data in `user_study/data/*.csv`, then run `user_study/analysis.py` | after the sessions |
| 6 | Finish the TODO parts of `report.md`: user-study results, discussion, conclusion | ~Dec 14 |
| 7 | Build the report PDF: 6–8 pages A4, at least 12 pt everywhere, including tables and captions | |
| 8 | Make the slides from `presentation/notes.md` and rehearse twice | Dec 15 |
| 9 | Build the supplement ZIP following `evaluation/README.md`. Leave out API keys and `milestone2/demo/S__87687197.jpg`, which shows a real person's name. | |
| 10 | Ask the TA when the report is due: the assignment says both Dec 16 and Dec 24 | now |

The presentation is on-site on **Dec 16**.
