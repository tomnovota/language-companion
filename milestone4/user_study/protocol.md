# User study protocol: Language Companion vs ChatGPT

## 1. Research questions and hypotheses

Language Companion (LC) is designed to give newcomers useful help with a real-world text **without writing a prompt**, in a form they can **check** (each original next to its translation), and to turn that situation into **practice**. We compare it with the tool our Milestone 1 interviewees actually use: a general chatbot (ChatGPT).

| RQ | Question | Hypothesis | Measures |
| --- | --- | --- | --- |
| RQ1 | Does LC help users get the right answer for a real situation? | H1: task correctness is at least as high with LC as with ChatGPT. | Correctness score (answer key) |
| RQ2 | Does LC make getting help faster and easier? | H2: shorter task time and fewer typed messages with LC. | Task time, number of messages/requests |
| RQ3 | How do users experience the two tools? | H3: higher usability (SUS) and lower workload (NASA-TLX) with LC. | SUS, NASA-TLX raw |
| RQ4 | Do users feel they can check and steer the AI? | H4: higher perceived verifiability and control with LC. | Custom 7-point items |
| RQ5 | Are users better prepared for the next visit? | H5: higher phrase-recognition score after practising with LC. | Recognition quiz (part 3) |

## 2. Design

- **Within-subjects**, one independent variable: **tool** (LC vs ChatGPT). Every participant uses both tools, one per task set.
- **Two matched task sets** (A and B), each with one menu task, one document task and one short practice. See `task_cards.md`.
- **Counterbalancing:** the order of the tools and the pairing of task set with tool are crossed (4 combinations). With 6 participants, combinations 1–4 are used once and 1–2 once more; record the combination so it can be checked for order effects.

| Participant | First | Second |
| --- | --- | --- |
| P1 | LC + set A | ChatGPT + set B |
| P2 | ChatGPT + set A | LC + set B |
| P3 | LC + set B | ChatGPT + set A |
| P4 | ChatGPT + set B | LC + set A |
| P5 | LC + set A | ChatGPT + set B |
| P6 | ChatGPT + set A | LC + set B |

- **Dependent variables:** task correctness, task time, number of messages, SUS, NASA-TLX (raw), custom items, quiz score, preference, interview answers.
- **Controlled factors**
  - Same phone, same network, same printed materials for everyone; the facilitator reads the same script.
  - **LC:** a fresh test account with the base profile (English native, learning Traditional Chinese, Taiwan, exchange student, Beginner). The facilitator sets the persona's note (for example "Lactose intolerant") **before** the task, because LC is designed to remember it; this is a deliberate part of the condition, and it is reported as such. Prompt mode is left at its default (*What should I do?*); participants may change it.
  - **ChatGPT:** the free ChatGPT app on the same phone, in a **temporary chat** (no memory, no custom instructions). Participants may type, dictate or attach photos, and they must tell it the persona's constraint themselves. Note the model shown in the app.
  - Both tools get a 3-minute guided try-out on a neutral photo (`materials/tryout.jpg`, not used in any task) before the first task with that tool.
- **Participants** must not read Chinese (self-reported level: none or a few characters), so the tool is necessary.

## 3. Participants

- At least 6 people who are not members of the group, ideally international students in Taiwan who do not read Chinese.
- Collect only: participant ID (P1…), age range, months in Taiwan, Chinese level (none / a few words / basic), how often they use ChatGPT, how often they use a translation app. No names in the data files. Consent forms are kept separately and not submitted.

## 4. Procedure (about 55 minutes)

| Step | Time | What happens | Recorded |
| --- | --- | --- | --- |
| 0 | 3 min | Welcome, purpose, consent (`consent.md`), background questions. | `participants.csv` |
| 1 | 3 min | Try-out of tool 1 on the neutral photo. | – |
| 2 | 12 min | Tool 1: menu task, then document task (task cards of the assigned set). The participant thinks aloud. | `tasks.csv`: time, messages, answers |
| 3 | 4 min | Tool 1: practice ("Prepare to order at this shop next week without your phone"). | practice time |
| 4 | 4 min | Questionnaire for tool 1 (SUS, NASA-TLX, custom items). | `questionnaire.csv` |
| 5–8 | 23 min | The same steps with tool 2 and the other task set. | same |
| 9 | 3 min | Recognition quiz for both sets (8 items, paper). | `quiz.csv` |
| 10 | 5 min | Preference and interview. | `questionnaire.csv`, notes |

### Measuring

- **Task time:** from "you may start" until the participant says their final answer, measured by the facilitator's stopwatch. Time limit: 6 minutes per task; when reached, record the answer given so far and `timed_out = 1`.
- **Messages:** every request to the AI the participant makes: each message typed or dictated to ChatGPT; in LC each *Translate*, each follow-up question, each change of prompt mode with a new translation. Taking or picking a photo is not a message by itself.
- **Correctness:** scored from the written answers with `answer_key.md`. Change during the study: the spoken order was planned as one more point, but it was not recorded, so it is left out for all participants and both tools.
- **Screen recording** of the phone (with consent) lets the team re-check time and messages. Delete recordings after the analysis; do not submit them.

## 5. Facilitator script (read aloud)

> Thank you for helping us. We are testing two tools that help newcomers in Taiwan with Chinese text. We are testing the tools, not you; there are no wrong answers about your experience. You will play a person with a small dietary or practical situation, use one tool for two short tasks, answer a few questions, and then do the same with the other tool. Please think aloud while you work. You can stop at any time.

Before each task: hand over the task card, say "You may start", start the stopwatch. Do not help with the tool during the task; if asked, say "Do whatever you would do on your own."

Practice step: "Next week you will go to this shop again, alone and without your phone. You have 4 minutes to use the tool to prepare however you like." With LC, show where Learn is if they do not find it within 30 seconds (record that you did).

## 6. Analysis plan

- Per participant and tool: correctness (0–5), total task time, total messages, SUS (0–100), NASA-TLX raw (mean of 6 subscales, 0–100), each custom item, quiz score (0–4).
- **Descriptive statistics:** median, IQR, mean, SD per tool; paired dot plots (one line per participant).
- **Tests:** paired, two-sided **Wilcoxon signed-rank test** per measure (exact p), because n = 6, the data are paired, and questionnaire scores are ordinal and may not be normal. Effect size: matched-pairs rank-biserial correlation. A paired t-test is reported alongside for task time as a sensitivity check. With n = 6 the smallest possible two-sided exact p is 0.031, so a non-significant result means "no evidence", not "no difference".
- **Order and set effects:** compare first vs second session and set A vs set B descriptively.
- **Preference:** count (and a two-sided exact binomial test against 50 %).
- **Qualitative:** think-aloud notes and interview answers coded into themes (what helped, what slowed down, trust and checking, practice) by two team members; report themes with counts and quotes.

Script: `analysis.py` (reads the CSV files in `data/`).
