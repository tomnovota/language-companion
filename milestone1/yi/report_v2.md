# Language Companion (Milestone 1)

## 1. Problem, Target Users & Motivation

### 1.1 Observed Problems

Our three interviews suggest that understanding translated words is not always enough to adapt to a new environment. 
A PhD newcomer in Canada described unfamiliar conversation topics and uncertainty about local wording.
A newcomer in Taiwan struggled with repeated prompting and menu translations that removed the original names.
A proficient English speaker in the United States wanted to see what unfamiliar dishes looked like, without taking additional lessons. [U1–U3]

**Problem Statement.**
People who come to a new environment often need quick, usable explanations of language and local context (e.g., history, superstition, politics,...) to complete everyday tasks and participate in social situations. 
They may need to retrieve the same information later, but do not necessarily want a comprehensive language course. 
The design problem is to support understanding, action, and selective reuse in daily life or conversation, rather than making every encounter an object to study.

### 1.2 Target users

Our primary users are international students and people whose immediate goal is to live, participate, and experience their surroundings with limited time, rather than who want some formal language learning. 
Our targaet users may be beginners or proficient speakers facing unfamiliar local knowledge. 
It covers the demand from who people lack motivation. 
However, the people who are curious and enthusiastic to learn thorough language can also benefit from our app.


### 1.3 Situations and value

Relevant situations include choosing from a menu, following laundry instructions, finding transport, reading campus notices, and joining a conversation. 
The desired benefit is to decide what to do or say with less effort, that is, it is not necessary to memorize every unfamiliar or uncommon expression. 
Fast answers, recoverable context, and the freedom to stop after receiving help are therefore crucial.

We propose optional explanations and practices of local customs, sensitive expressions, historical references, and civic or policy context. 
Notably, adaptation here means supporting participation, not requiring users to adopt particular cultural or political views.


<!-- Page break -->

## 2. User Research

**Method and Coverage.** 
We interviewed three participant and summarized the context below. The questions covered current activities, tools, valued aspects, difficulties, workarounds, desired improvements, and reactions to the idea. 

### 2.1 Context of Interviews
The backgrounds of our three interviewers are listed as follows.

1. **Background**
   - ***P1*** — PhD newcomer in Canada, intermidiate English. [U1]
   - ***P2*** — German newcomer, one month in Taiwan, no Chinese. [U2]
   - ***P3*** — Taiwanese student in the United States, strong English. [U3]
     
2. **How do you perform the activity now?**
   
   - ***P1:*** He currently seeks language assistance in daily life.
   For everyday situations, such as understanding bus-stop information, washing-machine instructions, or banking procedures, he consults Gemini or ChatGPT for translation and explanation.
   For social activities, he finds opportunities through departmental events, such as tea gatherings, university webpages, and university emails.
   He decides whether to attend based on his interest.

   - ***P2***: When the participant need to translate Chinese into English, he mainly uses LLMs. 
   He usually sends a photo, because he cannot type Chinese characters on his phone keyboard and a photo is also the fastest option.

   - ***P3***: Not report.
   
3. **What tools do you use?**
   
   - ***P1:*** He uses Gemini and ChatGPT for everyday questions, translations, and explanations.
   He appreciates Gemini’s speed when dealing with small practical problems.
   He also use then to filter some activities from university websites and university emails.
   For research, he mainly uses GPT and Codex to boost his research efficiency.

   - ***P2:*** He mainly uses Gemini and Claude. He uses them whenever he needs to translate written information, and sometimes to translate a sentence when he needs to talk with locals. 
   To learn Chinese, he used Duolingo for a short time.

   - ***P3:*** Use goole to find some items, and some of them are even not in English.
   
4. **What difficulties do you face?**

   - ***P1:*** Language barriers can reduce his willingness to speak.
   He also finds that some people around him discuss interests and topics with which he is unfamiliar, such as football or motor racing.
   Even when translation is available, unfamiliar subject matter can make it difficult to contribute to the conversation.
   He also mentioned the uncertainty about local customs and appropriate wording.
   For example, certain words may be offensive for the Black people.

   - ***P2:*** He uses these apps very often in daily life, and the whole process feels slow. 
   He has to write a prompt every time, so to save time he just writes "translate". This often leads to unwanted results. 
   For example, the LLM translates a menu but removes the original Chinese names, so when he wants to order, he has to search for the right item or ask the LLM again. 
   Another problem is that he often translates the same things repeatedly, such as the menu of a breakfast restaurant he visits regularly, and he would like to save the translation and open it again quickly. 
   Finally, he does not learn the local language at all and fully depends on the app, which he regrets.

   - ***P3:*** Many menu items are actually quite difficult to search for.
   
5. **What do you currently do, and how do you accomplish the task we want to support? How AI tools or software fit into your workflow**

   - ***P1:*** For practical tasks, he uses an Gemini and GPT to obtain enough understanding to handle the immediate situation.
   He also use them to filter some events from university webpages and emails.
   His priority is to resolve the question, rather than necessarily retain all the vocabulary involved.
   For social interaction, knowing the literal meaning of words does not necessarily give him enough background knowledge or confidence to participate.

   - ***P2:*** He tried to keep a separate LLM chat with saved menu translations, but the chat quickly became long and messy, so it did not help much. 
   He also tried Duolingo, but it teaches words he rarely uses in real life. At the moment, he has no effective solution for most of these problems.

   - ***P3:*** Not report.
   
    
6. **What are the most difficult, frustrating, or time-consuming parts?**

   - ***P1:*** The combination of language barriers, unfamiliar topics, and differences in interests that make conversations harder to enter or maintain.
   These difficulties reduce his willingness to speak and make interaction feel intimidating.
   This also happens in his lab.
   It will take lots of time to deliver an idea to others.

   - ***P2:*** The efficieny is a problem, and the existing apps also provide many rarely used words.

   - ***P3:*** Some items are really hard to find or understand.
   
7. **How do you currently deal with these difficulties? Do you have any workarounds?**

   - ***P1:*** For everyday problems, he relies on Gemini or ChatGPT rather than trying to learn every unfamiliar word or instruction in advance.
   For finding activities, he uses AI to filter existing university and departmental information channels.
   For social difficulties, he did not specify workaround.

   - ***P2:*** Not realy succesfully deal with the difficulties and problems.

   - ***P3:*** Since his English level is relatively strong, he can usually remember the words after seeing them a few times.
   Hence, he does not feel that he needs to download an app specifically for practice.
   
8. **What would you like to improve? What would make the activity easier or better?**

    - ***P1:*** He has two considerations.
    First, any new tool should preserve the convenience he already experiences.
    If every translation requires to be saved, reviewed, or studied, this could conflict with his goal of quickly completing an everyday task.
    Second, his social difficulties suggest a possible need for assistance beyond literal translation.
    For example, understanding an unfamiliar topic or finding a natural way to ask a follow-up question.

    - ***P2:*** Above all, he wants the app to be as fast and simple as possible. 
    He would like quick access to the camera, which is his main input method, and ideally the option to choose the default input method. 
    He wants a fast and clear way to save and access frequently used words, word sets and whole translated menus. 
    He would also like to set a basic custom prompt that adjusts how translations are done, and to learn the words over time, for example with Anki-style flashcards.
    
    - ***P3:*** Not report.
    
9. **Would the initial idea be useful? Why or why not? What would you change?**

    - ***P1:*** No, if everything is included in learning.
    If the users can have freedom to choose which content should be included in the learning pool, this may be a good idea.

    - ***P2:*** The participant said our app would clearly help him, as long as it is fast enough. 
    He often translates small things on the street and does not want to wait long for an LLM response. 
    Saving words is exactly what he is looking for, but he wants to sort and filter the saved items. 
    He would also like to categorize them, for example as a "fun fact" word, a word to actively practice, or a full translated menu. 
    He likes that the app uses the full context, including information about the user. He would not use grammar lessons, and mainly wants help with basic "survival" translation.
    
    - ***P3:*** He would be interested if our app provides an immediate translation of a menu.

### 2.2 Summary of Findngs

1. ***Existing AI assistants already meet many of immediate practical needs, while some do not.***

   Gemini and ChatGPT can handle everyday questions and translations, and they are convenient and efficient [U1].
   But for Google Translation or language-practicing apps, everything becomes messy [U2], especially for menu translation [U3].
   
2. ***Social participation can require more than knowing the translated words.***

   Aside from translation, the most significant difficulty part is the unfamiliar conversation topics, differences in interests, and uncertainty about how to participate.
   Literal translation or learning alone may not address all of these concerns. [U1]
   
3. ***Remembering information and learning language are different goals.***

   A translation request may be a one-time practical need.
   Automatically treating every request as a vocabulary-learning task could be inappropriate.
   Specifically, users might want to find a translated instruction again without wanting to memorize its wording.
   Alternatively, users might also want to practice a useful phrase so that he can use it repeatedly. [U1]


### 2.3 Design Implications

- ***Assistance does not Equate Study.***
  
  P1 wants control, P2 wants selective survival vocabulary, and P3 wants understanding without another learning tool. P
  The app should provide independent routes for one-time help, reference storage, and optional practice. [U1–U3]

- ***Convenience is not Uniform.***
  
  P1 finds Gemini is quick, and P2 finds repeated prompting is annoying. So we should preserve original text beside translations and make frequently used content easy to retrieve. [U1–U2]

- ***Context can be Social.***
  
  P1 needs local background and knowledge for participation. 
  This may be the main point, since most existing apps only provide language practices, rather than the local knowledge. [U1]


<!-- Page break -->

## 3. Competitive Analysis / Related Work

We selected five similar products shown as below.

### 3.1 Google Gemini

- ***Users and Function:*** Users are most of the people. It is a general assistant for everyday questions and study. It includes image/document input, personalized context, and generated exercises.
- ***Fit:*** P1 and P2 already use it for practical understanding.
- **Limit:** P2 reports repeated prompts and messy saved menu [U2]. Furthermore, an item-level workflow separating reference-only material from approved practice is missing [U1].

### 3.2 SnapVerbo

- ***Users and Function:*** Users are language learners in a new environment. It can capture text from real-world written materials, translate selected expressions, retain images and tags, organize wordbooks, and review using repetition. 
- ***Fit:*** It links translation, context, saving, and learning. 
- ***Limit:*** The workflow emphasizes vocabulary review, but there is no option to remove data from learning and practicing [U1]. 

### 3.3 CapWords

- ***Users and Function:*** Users are language learners. They can practice with flashcards based on photos and an AI speaking buddy. 
- ***Fit:*** Saved words can appear in later conversations. 
- ***Limit:*** A complete menu-to-action workflow and explicit options to choose whether users want to learn it do not exist. [U2]

### 3.4 Naver Papago

- ***Users and function:*** Users are who often receive text, image, voice, conversation, and document that require translation. 
- ***Fit:*** It can turn material from photos into vocabulary notes. 
- ***Limit:*** There are confusing translations. [U2]

### 3.5 LL Vocabulary

- ***Users and Function:*** Users are langauge learners. It can scan text, obtain meanings, save vocabulary, and practice with flashcards, quizzes, writing, and sentence exercises. 
- ***Fit:*** It matches our translation-to-learning idea. 
- ***Limit:*** It only focus on learning words, rather than context based on the environment. [U3]

### Summary.

Translation-to-learning already exists. 
Our opportunity is to test an workflow that preserves flexibility, efficiency and practicability. 
Furthermore, it will be more distinguishable if it include vocabulary, sentences, and knowledge based on local customs, cultures, and history.


# 4. Visual Representation (Workflow)

```mermaid
flowchart TD
 J[User: choose mode] -->|Translation Mode| A[User: provide photo / text / voice ]
 J -->|Practice Mode| K[User: Practice stored and generated words or sentences]
 A --> B[AI: translation + context ]
 B --> C[User: recieved the translated display]
 C --> D{Choose what happens next}
 D -->|Use once| E[No saved item or practice input]
 D -->|Save reference| F[Searchable reference and is excluded from practice]
 D -->|Practice later| G[Data be stored into the practice dataset]
 G --> K
 K --> I[User feedback, correction, or removal]
 I --> K
```

### Sources

*Interview evidence:* [U1] Yu-An's Report: Canada newcomer and competitor notes. [U2] Pavel's Report: Taiwan newcomer and team app trials. [U3] Yi-An's Report: U.S. student and competitor notes.

*References*:

[1] Google. [Gemini file and image analysis](https://support.google.com/gemini/answer/14903178?hl=en).

[2] Google. [Gemini quizzes, flashcards, and study materials](https://support.google.com/gemini/answer/16275879?hl=en).

[3] Google. [Gemini Personal Intelligence](https://gemini.google/overview/personal-intelligence/).

[4] SnapVerbo. [Official user guide](https://snapverbo.com/guide/).

[5] HappyPlan Tech. [CapWords: App Store description and version history](https://apps.apple.com/us/app/capwords-ai-language-tutor/id6738896465).

[6] NAVER. [Papago: App Store description, including Edu](https://apps.apple.com/us/app/naver-papago-ai-translator/id1147874819).

[7] LL Vocabulary. [Official features, audiences, and practice modes](https://www.llvocabulary.com/).
