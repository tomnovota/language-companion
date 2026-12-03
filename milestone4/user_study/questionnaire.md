# Questionnaires

Can be run on paper or in a form (Google Forms / Microsoft Forms). Record the answers in `data/questionnaire.csv` with the item codes below.

## Background (once, at the start)

| Code | Question | Answer |
| --- | --- | --- |
| bg_age | Age range | 18–22 / 23–27 / 28–35 / 36+ |
| bg_months | Months in Taiwan | number |
| bg_chinese | Chinese reading level | none / a few characters / basic |
| bg_chatgpt | How often do you use ChatGPT or another AI chatbot? | never / monthly / weekly / daily |
| bg_translate | How often do you use a translation app abroad? | never / monthly / weekly / daily |

## After each tool

### System Usability Scale (Brooke, 1996), 1 = strongly disagree … 5 = strongly agree

| Code | Item |
| --- | --- |
| sus1 | I think that I would like to use this tool frequently. |
| sus2 | I found the tool unnecessarily complex. |
| sus3 | I thought the tool was easy to use. |
| sus4 | I think that I would need the support of a technical person to be able to use this tool. |
| sus5 | I found the various functions in this tool were well integrated. |
| sus6 | I thought there was too much inconsistency in this tool. |
| sus7 | I would imagine that most people would learn to use this tool very quickly. |
| sus8 | I found the tool very cumbersome to use. |
| sus9 | I felt very confident using the tool. |
| sus10 | I needed to learn a lot of things before I could get going with this tool. |

Score: odd items (x − 1), even items (5 − x), sum × 2.5 → 0–100.

### NASA-TLX, raw (Hart, 2006), 0–100 in steps of 5 (0 = very low, 100 = very high; for performance 0 = perfect, 100 = failure)

| Code | Item |
| --- | --- |
| tlx_mental | Mental demand: how mentally demanding were the tasks? |
| tlx_physical | Physical demand: how physically demanding were the tasks? |
| tlx_temporal | Temporal demand: how hurried or rushed was the pace? |
| tlx_performance | Performance: how successful were you in doing what you were asked? (0 = perfect) |
| tlx_effort | Effort: how hard did you have to work to reach your level of performance? |
| tlx_frustration | Frustration: how insecure, discouraged, irritated or stressed were you? |

Score: the mean of the six (raw TLX), 0–100, lower is better.

### Our items, 1 = strongly disagree … 7 = strongly agree

| Code | Item | Construct |
| --- | --- | --- |
| c_prompt | I could get the help I needed without having to think about how to ask. | prompting effort |
| c_check | I could check whether the AI's translation was right. | verifiability |
| c_trust | I trusted the information the tool gave me. | trust |
| c_control | I felt in control of how the AI helped me. | control |
| c_fit | The help fitted my personal situation (diet, allergy, scooter…). | personalisation |
| c_ready | After practising, I feel more ready to handle this situation without my phone. | readiness |

## At the end

| Code | Question |
| --- | --- |
| pref | Which tool would you rather use the next time you face a text like this? (Language Companion / ChatGPT / no preference) |
| pref_why | Why? (free text) |

### Interview (5 minutes, notes)

1. What was the most helpful thing in each tool? The most annoying?
2. Was there a moment when you were unsure whether the AI was right? What did you do?
3. How did you check the translation, if at all?
4. In the practice part, what did you do, and would you do that in real life?
5. If you could change one thing in Language Companion, what would it be?
