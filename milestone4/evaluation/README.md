# Milestone 4 supplementary materials: Language Companion (group 7)

## Organisation

```
evaluation/                      technical evaluation
  cases/translate_cases.json     part A: 8 test cases, reference checklists, criteria
  cases/lesson_cases.json        part B: 6 learners, expected needs, criteria
  cases/photos/                  test photos (resized like the app uploads them, metadata removed)
  scripts/runTranslate.ts        part A: harness (the app's translate action) vs a plain and a careful prompt
  scripts/runLessons.ts          part B: lessons with full context / no memory / profile only
  scripts/judge.ts               LLM-as-a-judge (gpt-5.5), rubrics, two passes per output
  results/translate|lessons/     every model output with tokens and timing (one JSON per run)
  results/judge/                 every judge verdict
  analysis/technical.py          tables, tests, judge agreement, figures -> analysis/out/
  report.md                      draft of the report
user_study/                      user study
  protocol.md                    design, counterbalancing, procedure, facilitator script, analysis plan
  consent.md, task_cards.md, answer_key.md, quiz.md, questionnaire.md
  materials/                     menus, printable medicine label and laundry panel, try-out photo
  data/                          anonymised data (participant IDs only)
  analysis.py                    statistics and figures -> user_study/out/
```

The prompts under test are the app's own (`src/app/api/companion/prompts.ts`); the scripts import the app's server code from `src/` and replace only the database (photos inline, memory in an in-memory store). Nothing in the app was changed for the evaluation.

## Reproducing

Requirements: Node.js 20+ with the app's dependencies installed (`cd src && npm install`), an OpenAI API key in `src/.env.local` (`OPENAI_API_KEY=…`, not included), Python 3.13 and `uv`.

```bash
cd milestone4/evaluation
npm install                                   # tsx
npx tsx scripts/runTranslate.ts --runs 3      # part A, 72 runs (existing results are skipped; delete results/translate to re-run)
npx tsx scripts/runLessons.ts --runs 3        # part B, 54 runs
npx tsx scripts/judge.ts --passes 2           # 252 verdicts
uv venv analysis/.venv --python 3.13 && uv pip install -p analysis/.venv/bin/python -r analysis/requirements.txt
analysis/.venv/bin/python analysis/technical.py
cd .. && evaluation/analysis/.venv/bin/python user_study/analysis.py
```

Model outputs vary between runs, so a re-run gives similar but not identical numbers; the analysis of the included results reproduces the report exactly.

## Method details not in the report

- Photos: longest side at most 2048 px, as the app uploads them, `detail: high`; model settings are the defaults.
- Prices that are smudged on a photo are not scored. Items whose price is not visible are listed separately, so invented prices can be counted; only one plain-prompt run invented one (T4).
- The careful prompt is the plain message followed by `carefulRules` in `scripts/runTranslate.ts`. It has no system prompt, JSON schema, example or prompt modes.
- Judge agreement between the two passes: criteria κ = 0.90 (part A) and 0.96 (part B), item presence 0.94, item price 0.99, personal phrase 0.86, violation 0.91. The 1–5 scores were identical in 74 % (A) and 78 % (B) of the outputs.
- During development we found one error in our own reference: two notes of the bank form (T5) were missing from the checklist, so a correct translation of them was judged as invented. We added them and judged T5 again.
- Failures not discussed in the report: the harness read 特調紅茶 (special black tea) as Korean black tea in all three T3 runs; on T5 it told the learner what to fill in less completely than the plain prompt (criterion c2: 0.33 vs 0.67); one full-context lesson repeated a known phrase.
- All tables, tests per metric and results per case: `analysis/out/technical_tables.md`.

## Use of AI

Test cases and reference checklists were written by the team from the photos (AI helped draft them; prices and meanings were checked against the photos). Outputs were scored by an LLM judge (`gpt-5.5`, rubric in `scripts/judge.ts`). Each output was judged in two independent passes to measure the judge's consistency. No AI output was used in place of a participant in the user study.
