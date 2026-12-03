# Milestone 4 supplementary materials: Language Companion (group 7)

## Organisation

```
evaluation/                      technical evaluation
  cases/translate_cases.json     part A: 8 test cases, reference checklists, criteria
  cases/lesson_cases.json        part B: 6 learners, expected needs, criteria
  cases/photos/                  test photos (resized like the app uploads them, metadata removed)
  scripts/runTranslate.ts        part A: harness (the app's translate action) vs direct-prompt baseline
  scripts/runLessons.ts          part B: lessons with full context / no memory / profile only
  scripts/judge.ts               LLM-as-a-judge (gpt-5.5), rubrics, two passes per output
  results/translate|lessons/     every model output with tokens and timing (one JSON per run)
  results/judge/                 every judge verdict
  analysis/technical.py          tables, tests, judge agreement, figures -> analysis/out/
  analysis/make_audit.py         sample for the hand audit of the judge -> analysis/audit/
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
npx tsx scripts/runTranslate.ts --runs 3      # part A, 48 runs (existing results are skipped; delete results/translate to re-run)
npx tsx scripts/runLessons.ts --runs 3        # part B, 54 runs
npx tsx scripts/judge.ts --passes 2           # 204 verdicts
uv venv analysis/.venv --python 3.13 && uv pip install -p analysis/.venv/bin/python -r analysis/requirements.txt
analysis/.venv/bin/python analysis/technical.py
cd .. && evaluation/analysis/.venv/bin/python user_study/analysis.py
```

Model outputs vary between runs, so a re-run gives similar but not identical numbers; the analysis of the included results reproduces the report exactly.

## Use of AI

Test cases and reference checklists were written by the team from the photos (AI helped draft them; prices and meanings were checked against the photos). Outputs were scored by an LLM judge (`gpt-5.5`, rubric in `scripts/judge.ts`), validated by two independent judge passes and a hand audit of a random sample. No AI output was used in place of a participant in the user study.
