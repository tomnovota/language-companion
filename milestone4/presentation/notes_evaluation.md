# Final presentation: evaluation and limitations (16 Dec 2026)

Slides 14–19, after the motivation / system / harnessing part in `notes.md`. Time: 5 min evaluation + 1 min limitations.

**Slides:** https://claude.ai/artifact/PYLW1kuX7tHdp9P2cSEptj (6 slides, same script in the speaker notes; private until shared).

Numbers come from `evaluation/analysis/out/technical_tables.md` and, for the user study, from `user_study/analysis.py` (`user_study/out/summary.md`).

| Slide | Content | Time |
| --- | --- | --- |
| 14 | How we tested the AI | 0:35 |
| 15 | Results: translation | 1:05 |
| 16 | Results: lessons | 0:55 |
| 17 | User study: design | 0:40 |
| 18 | User study: results | 1:00 |
| 19 | Limitations, next steps, closing | 0:55 |
| | **Total** | **5:10** at a slow pace (100 words a minute) |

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

### Slide 18: User study: results (1:00)

> So what was different? The clearest result is effort. The tasks felt much less demanding with our app: 23 out of 100, against 44 with ChatGPT. That was true for all six people.
>
> With our app, all six also got the total price right. With ChatGPT, only two did.
>
> And after practising, people felt more ready for their next visit: 5.8 out of 7, against 3.2.
>
> Our app also came out slightly faster, by about half a minute. But with only six people, that could be just chance. So we see these results as a direction, not proof.

### Slide 19: Limitations, next steps, closing (0:55)

> Our app’s biggest limitation is the one you saw earlier: a wrong price, like with the crêpe. Our evaluation was also small, we wrote the cases ourselves, and an AI scored them.
>
> So next, we want to mark prices the AI isn’t sure about, read unclear parts of a photo again, and test the app for several weeks in real life.
>
> Our main lesson is this: AI helps most when it knows your situation, and when you can check it.
>
> That’s Language Companion: help now, practice for next time. Thank you!

## Q&A prep

**"Couldn't a good prompt do the same?"**
Yes, for one answer. We tested that too: the same model with our rules written out as one careful prompt, about 240 words. It was as good as our app: criteria 95 against 94 percent, usefulness 4.1 against 4.0. So the quality comes from the instructions. Our app gives that quality to people who don't write such prompts, its answers are about half as long, and it can save them and turn them into lessons.

**"Can you trust an AI judge?"**
Not completely. It scored every answer twice, and the two passes agreed very well (kappa 0.90 and 0.96 on the pass/fail criteria). But agreeing with itself does not prove it is right. People did not systematically check its scores, and that is a limitation of our study.

**"Are the results statistically significant?"**
For translation quality, no: with 8 cases we only see a tendency (criteria p = 0.06, usefulness p = 0.20). The slower time is significant (p = 0.008). For lessons, full context beats profile only on relevance (p = 0.031). In the user study, only preference and workload reach p = 0.031. We tested twelve measures without a correction, so even those are a direction.

**"Is the 95 % against 80 % only one case?"**
Mostly. Without the emergency alert it is 95 % against 91 %. The clearer difference is in printed values.

**"You say the app is slower than a plain prompt, but faster in the user study?"**
These are two different times. In the technical test we measured only how long the AI takes to answer, and our app is slower there. In the user study we measured the whole task, including typing and reading. There our app was about 30 seconds faster on average (4 of 6 people), but that could be chance (p = 0.56).

**"Which tool would people choose next time?"**
All six said our app. But two of them are relatives of a team member, and people tend to be polite in such a study. That is why we did not put it on the slide.

**"Why only six participants?"**
It is the minimum for this milestone, and each person tested both tools, so we compare every person with themselves. We treat the results as a direction. Two participants are relatives of a team member, so they may be more positive about our app.

**"How would you fix the wrong prices?"**
Ask the model to mark values it is not sure about, read that part of the photo again at a higher zoom, and show the photo next to the price.

**"How could people check the translation at all?"**
The Chinese itself, they could not, and we did not ask them to. They could compare the price with the photo, because numbers are readable, but nobody did. So this is a design problem, and the app should point out what it is not sure about.

**"Where did ChatGPT users get the price wrong?"**
In the menu task, 4 of 6 wrote a total that did not match what they ordered, or was over the budget. We count the final answer of the person, so it can be ChatGPT's mistake or their own.

**"Did people really learn something?"**
We can't claim that. The practice in the study was short, often under two minutes, and the word quiz was right after it. That needs a study over several weeks.
