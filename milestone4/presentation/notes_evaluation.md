# Final presentation: evaluation and limitations (16 Dec 2026)

Slides 14–19, after the motivation / system / harnessing part in `notes.md`. Time: 5 min evaluation + 1 min limitations.

**Slides:** https://claude.ai/artifact/TUHjW2nAT8a5Qbsz8SfkjA (shared deck, slides 1–19, same script in the speaker notes).

Numbers come from `evaluation/analysis/out/technical_tables.md` and, for the user study, from `user_study/analysis.py` (`user_study/out/summary.md`).

| Slide | Content | Time |
| --- | --- | --- |
| 14 | How we tested the AI | 0:40 |
| 15 | Results: translation | 1:25 |
| 16 | Results: lessons | 1:10 |
| 17 | User study: design | 0:50 |
| 18 | User study: results | 1:00 |
| 19 | Limitations, next steps, closing | 1:20 |
| | **Total** | **6:25** at a slow pace (100 words a minute) |

## Script

### Slide 14: How we tested the AI (0:40)

> **Thanks, Tomáš. Let’s start with the first part of our app evaluation, which is about the harness.**
>
> We prepared eight situations, like menus, a bank form and an emergency alert. The same model answered each one in three ways: through our app, with a plain chat message, and with a careful prompt, where we wrote out all our rules.
>
> We repeated that three times, and a larger model scored the answers against our checklist.

### Slide 15: Results: translation (1:25)

> **So does the harness help?** Compared with a plain prompt, yes. Our app scored much better on both of the charts: it got more of the numbers right, and it translated more of the items.
>
> But we also found that the careful prompt did as well, even a little better. So the quality comes mainly from good instructions, not from our format. What our app really adds is that you don’t need to write that 240-word prompt yourself.
>
> We also found that our app can have trouble reading prices correctly, especially when they are handwritten. For example, on the breakfast menu from the demo, the basil egg pancake costs 30, but our app said 50, all three times.
>
> A wrong price is worse than no price. So people must be able to check if the AI is right.

### Slide 16: Results: lessons (1:10)

> **The second question: if the app knows more about you, does it make better lessons?**
>
> We made up six test learners and wrote down what each one needs to learn. Then we checked how much of it was really in the lesson the app made.
>
> With only a basic profile, it was 25 percent. With the history of past translations, 65. And with the agent’s memory, 91.
>
> For example, one student had to fill in a bank form. Only the version with the agent’s memory actually made a lesson with the words the student needed.
>
> So the best lessons use both: who you are, and what you have done before.

### Slide 17: User study: design (0:50)

> **So far, we only tested the AI.** But does it help real people?
>
> We compared our app with ChatGPT, because that’s what the people we interviewed mostly used for this task. We tested it with six people who don’t read Chinese. They used both tools, one after the other, and did the same kind of tasks with each.
>
> They ordered from a Chinese menu, read a medicine bag or a washing machine, and prepared for their next visit.
>
> Then we compared how well it went, and how it felt.

### Slide 18: User study: results (1:00)

> **So how did it go?** The clearest result is effort. The tasks felt much less demanding with our app: 23 out of 100, against 44 with ChatGPT. That was true for all of the participants.
>
> In the menu task, they had to order a meal and say how much it would cost. With our app, all six got the price right. With ChatGPT, only two did.
>
> And after practising, people felt more ready for next time: 5.8 out of 7, against 3.2.
>
> Our app also came out slightly faster, by about half a minute. But we have to say that with only six people tested, this difference could just be a coincidence. So we see these results as a direction, not proof.

### Slide 19: Limitations, next steps, closing (1:20)

> **Of course, our app isn’t perfect, and it has its limitations.** It can still make mistakes when it reads a photo, like the egg pancake price you saw earlier. And these mistakes are very hard to notice if you can’t read the original language. It is also a bit slower: it takes about two seconds longer to answer than a plain prompt.
>
> Our evaluation was also small, we wrote the test cases ourselves, and an AI scored the answers.
>
> So our next steps would be to make the app mark what the AI isn’t sure about, let it read unclear parts of the photo again, and run a bigger test for several weeks in real life.
>
> That’s our app, Language Companion. Thank you for your attention!

## Q&A prep

**"What are the learner needs, and who decided them?"**
For each of the six test learners we wrote down one to three things a good lesson should teach them now. For example, the student with the returned bank transfer needs the words for "account number" and "signature". A script then checked if the lesson teaches those words. We made the lists ourselves, and that is a limitation.

**"Couldn't a good prompt do the same?"**
Yes, for one answer. We tested that too: the same model with our rules written out as one careful prompt, about 240 words. It was as good as our app: criteria 95 against 94 percent, usefulness 4.1 against 4.0. So the quality comes from the instructions. Our app gives that quality to people who don't write such prompts, its answers are about half as long, and it can save them and turn them into lessons.

**"Can you trust an AI judge?"**
Not completely. It scored every answer twice, and the two passes agreed very well (kappa 0.90 and 0.96 on the pass/fail criteria). But agreeing with itself does not prove it is right. People did not systematically check its scores, and that is a limitation of our study.

**"Are the results statistically significant?"**
For translation quality, no: with 8 cases we only see a tendency (criteria p = 0.06, usefulness p = 0.20). The slower time is significant (p = 0.008). For lessons, our app covered more of the needs than profile only for five of six learners and the same for one (p = 0.06), and the judge's relevance score was higher for all six (p = 0.031). In the user study, only preference and workload reach p = 0.031. We tested twelve measures without a correction, so even those are a direction.

**"Is the 95 % against 80 % only one case?"**
Mostly. Without the emergency alert it is 95 % against 91 %. The clearer difference is in printed values.

**"You say the app is slower than a plain prompt, but faster in the user study?"**
These are two different times. In the technical test we measured only how long the AI takes to answer, and our app is slower there. In the user study we measured the whole task, including typing and reading. There our app was about 30 seconds faster on average (4 of 6 people), but that could be chance (p = 0.56).

**"Which tool would people choose next time?"**
All six said our app. But all of them know us personally, and people tend to be polite in such a study. That is why we did not put it on the slide.

**"Why only six participants?"**
It is the minimum for this milestone, and each person tested both tools, so we compare every person with themselves. We treat the results as a direction. All participants know us personally, so they may be more positive about our app.

**"How would you fix the wrong prices?"**
Ask the model to mark values it is not sure about, read that part of the photo again at a higher zoom, and show the photo next to the price.

**"How could people check the translation at all?"**
The Chinese itself, they could not, and we did not ask them to. They could compare the price with the photo, because numbers are readable, but nobody did. So this is a design problem, and the app should point out what it is not sure about.

**"Where did ChatGPT users get the price wrong?"**
In the menu task, 4 of 6 wrote a total that did not match what they ordered, or was over the budget. We count the final answer of the person, so it can be ChatGPT's mistake or their own.

**"Did people really learn something?"**
We can't claim that. The practice in the study was short, often under two minutes, and the word quiz was right after it. That needs a study over several weeks.
