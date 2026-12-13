# Final presentation: evaluation and limitations (16 Dec 2026)

Slides 14–19, after the motivation / system / harnessing part in `notes.md`. Time: 5 min evaluation + 1 min limitations.

**Slides:** https://claude.ai/artifact/PYLW1kuX7tHdp9P2cSEptj (6 slides, same script in the speaker notes; private until shared).

Numbers come from `evaluation/analysis/out/technical_tables.md`. Every `[__]` waits for the user-study results: run `user_study/analysis.py`, never fill them in by hand.

| Slide | Content | Time |
| --- | --- | --- |
| 14 | How we tested the AI | 0:35 |
| 15 | Results: translation | 1:05 |
| 16 | Results: lessons | 0:55 |
| 17 | User study: design | 0:40 |
| 18 | User study: results (DRAFT until all 6 sessions are done) | 1:05 |
| 19 | Limitations, next steps, closing | 0:55 |
| | **Total** | **5:15** at a slow pace (100 words a minute) |

## Script

### Slide 14: How we tested the AI (0:35)

> Thanks, Tomáš. Let’s start with the first question: the harness.
>
> We prepared eight situations, like menus, a bank form and an emergency alert. Each one went to the same model twice: once through our harness, and once as a normal chat message.
>
> We repeated that three times, and a larger model scored the answers against our checklist.

### Slide 15: Results: translation (1:05)

> The short answer is yes, but with one catch.
>
> Our app translated 95 percent of the items, and the plain prompt 80. Most of that gap comes from the emergency alert: the plain prompt only said “No,” while our app explained the danger.
>
> The biggest difference is in printed values, like prices: 71 percent against 21.
>
> But here is the catch. At the same breakfast shop you saw in the demo, prices are handwritten. The basil crêpe costs 30, but our app said 50, all three times.
>
> A wrong price is worse than no price. So people must be able to check the AI.

### Slide 16: Results: lessons (0:55)

> The second question was about context: does it make the lessons more personal?
>
> With only a profile, lessons were generic: 2.5 out of five. With the learner’s history, 3.9. With the agent’s memory, 4.3, but that last step is not statistically significant.
>
> For example, one student’s bank transfer was returned. With only a profile, the app taught asking for directions. With history, ordering noodle soup. Only with memory did it teach the words for the bank form.
>
> So good lessons come from what you did, not from who you are.

### Slide 17: User study: design (0:40)

> So far, we only tested the AI. But does it help real people?
>
> We invited six people who don’t read Chinese. Everyone used both our app and ChatGPT, and we switched the order to keep it fair.
>
> They ordered from a menu, read a medicine bag or a washing machine, and practised for their next visit.
>
> We measured correct answers, time and usability, and then we interviewed them.

### Slide 18: User study: results (DRAFT until all 6 sessions are done) (1:05)

> [DRAFT: numbers come after all 6 sessions.]
>
> [__ of 6] people would choose our app next time, mainly because [__].
>
> With our app, they got [__] of 5 answers right, and with ChatGPT [__]. The time was [__].
>
> But the most important finding is about trust. We asked if they checked the translation, and [__ of 6] did not. One person said: “I have no way to check it. I trusted the AI.”
>
> That brings us back to the wrong price. Our app shows the original next to every line, but if you can’t read Chinese, that is not enough.
>
> It’s a small group, so this is a direction, not proof.

### Slide 19: Limitations, next steps, closing (0:55)

> That is also our biggest limitation: the app can misread a price, and the user may not notice. Our evaluation was also small, we wrote the cases ourselves, and an AI scored them.
>
> So next, we want to mark prices the AI isn’t sure about, read unclear parts of a photo again, and test the app for several weeks in real life.
>
> Our main lesson is this: AI helps most when it knows your situation, and when you can check it.
>
> That’s Language Companion: help now, practice for next time. Thank you!

## Q&A prep

**"Why is your baseline just one simple prompt?"**
It is what our users do today: one normal message with the same information. A carefully written prompt would probably state more prices. That is a limitation of our test. But our users told us they do not want to write such prompts.

**"Can you trust an AI judge?"**
Not completely. It scored every answer twice, and the two passes agreed very well (kappa 0.90 and 0.96 on the pass/fail criteria). But agreeing with itself does not prove it is right. We checked 8 outputs by hand, and found one mistake in our own checklist, which we fixed. A larger check by hand is still to do.

**"Are the results statistically significant?"**
For translation quality, no: with 8 cases we only see a tendency (criteria p = 0.06, usefulness p = 0.20). The slower time is significant (p = 0.008). For lessons, full context beats profile only on relevance (p = 0.031).

**"Is the 95 % against 80 % only one case?"**
Mostly. Without the emergency alert it is 95 % against 91 %. The clearer difference is in printed values.

**"Why only six participants?"**
It is the minimum for this milestone, and each person tested both tools, so we compare every person with themselves. We treat the results as a direction. Two participants are relatives of a team member, so they may be more positive about our app.

**"How would you fix the wrong prices?"**
Ask the model to mark values it is not sure about, read that part of the photo again at a higher zoom, and show the photo next to the price.

**"Did people really learn something?"**
We can't claim that. The practice in the study was short, often under two minutes, and the word quiz was right after it. That needs a study over several weeks.
