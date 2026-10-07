# Topic: Language Companion

## Motivation

Language apps often teach general vocabulary and grammar. However, each person has unique language needs, and for that reason, they need to learn specific words and phrases rather than general ones. People who have just started living in a new country need to learn the language quickly, especially the parts that are relevant to their daily lives. They often need help translating restaurant menus and signs, navigating public transportation, or understanding washing machine manuals. Users often use translation apps and chatbots to get help, effectively separating the translation and learning processes. The specific vocabulary needed for language learning and practice may be derived from the situations that people encounter.

### Aim of the project

The aim is to personalize language learning and make it more effective by using information from the user's previous translations and other contextual information. The aim is to provide relevant vocabulary and phrases for each user's lifestyle. A further goal is to improve the translation process by providing more insight into the translated input, making the translation itself context-aware, and enabling a conversation window where the user can request further clarification and ask additional questions. To make the translation process more convenient, frequent scenarios, such as restaurant menus, are predefined so that the user does not need to request translations for these scenarios manually. In addition, the system will enable users to save translations and further explanations for future use.

### Target users

International students and expatriates who have recently moved to a new country, need to start living in a foreign environment, and need to learn the local language effectively.

### Situation description

An international student moves to a foreign country and has difficulty understanding a restaurant menu. The student needs to translate the menu and understand how to order, what types of food are available, and how to fill out the order form. Context-aware translation and further explanation are required to help the student understand the menu and place an order. Later, the student also needs washing machine instructions to be translated and explained. The student needs help from local people to find a bus stop. In this scenario, speech translation is needed to help the student communicate with locals.

When the student starts learning the language through a mobile app in order to manage these situations independently, they need to learn vocabulary and phrases that are relevant to their daily lives. Mainstream language-learning apps do not provide this kind of personalized learning experience, and it takes a considerable amount of time to learn the relevant vocabulary and phrases.

### Worth discussing

1. Avoiding unnecessary vocabulary and phrases during the language-learning process.
2. Faster and more direct language learning.
3. A faster and more convenient translation process for specific situations.

## User Research

**Currently used tools:**

[Duolingo](https://www.duolingo.com/), [ChatGPT](https://chatgpt.com/), [Gemini](https://gemini.google.com/)

**How is the problem addressed now?**

The people in our study are not generally interested in learning the language well. Rather, they are interested in getting translations and understanding the situations they encounter. To achieve this, they mostly use chatbots, mainly ChatGPT and Gemini. They write prompts asking for translations and further explanations. They have tried language-learning apps in the past, but they did not find them attractive because they place little emphasis on the vocabulary and phrases relevant to their daily lives. Translation apps do not provide context-aware translations, resulting in poor translation quality. They also lack the possibility of asking additional questions about the translated input.

**What do they like and dislike about the current approach?**

Regarding the translation process and help with understanding the situations they encounter, users generally praise the speed and convenience of receiving immediate assistance from chatbots.

What they dislike is having to write similar prompts each time they encounter situations that occur regularly. This leads to simplified prompts and lower-quality translations.

They also dislike the fact that they cannot ask additional questions about the translated input in mainstream translation apps.

A major issue is accessing previously translated input and its further explanation for future use. Mainstream translation apps do not provide this feature. On the other hand, chatbots serve other purposes, so finding previous translations is time-consuming.

Regarding language learning, they do not use language-learning apps because these apps do not provide only the basic vocabulary and phrases relevant to their daily lives.

**Opinion about the proposed solution:**

Based on the survey, the proposed solution addresses problems that users face in their daily lives. If the app is simple and fast enough, users would be interested in using it as an alternative to mainstream chatbots and translation apps. The language-learning part of the app is not a priority for them, but they would be interested in trying it if it were simple and fast enough.

## Competitive Analysis

### Similar products

#### 1. [LL Vocabulary](https://apps.apple.com/rw/app/ll-vocabulary-learn-words/id6765633641)

* **What does it do?** Allows users to scan everyday printed texts, such as signs, menus, and documents, using their camera, translate unfamiliar words, and automatically build customizable flashcard decks for spaced-repetition practice.
* **Who are the target users?** Independent learners, students, and travelers who want to build personalized vocabulary lists directly from physical print media.
* **How does it address our problem?** It bridges immediate real-world text encounters with personalized vocabulary building, avoiding generic, static word lists.
* **What are its limitations for our target users?** It operates strictly as an OCR dictionary and flashcard maker. It does not provide contextual explanations, such as explanations of cultural food items or appliance settings; it does not offer an interactive chat for follow-up questions; and it lacks real-time, multi-turn voice interaction for navigating daily scenarios.

#### 2. [LingoCapture](https://www.lingocapture.com/)

* **What does it do?** An AR/AI-based language-acquisition app that identifies real-world objects and text through camera capture, generates contextual micro-lessons, and feeds saved captures into conversational AI role-play scenarios.
* **Who are the target users?** Gamified, self-directed learners who prefer visual and environmental immersion over traditional curriculum-based drills.
* **How does it address our problem?** It grounds vocabulary acquisition in physical objects and situational encounters, such as café ordering and public transportation.
* **What are its limitations for our target users?** It is heavily oriented toward language-acquisition drills and role-play games rather than functional, high-utility translation. When a user is in a hurry and trying to decipher an appliance interface or an intricate dining bill, LingoCapture's multi-step learning loops introduce unnecessary friction compared with immediate situational resolution.

#### 3. [CapWords](https://capwords.app/)

* **What does it do?** Uses camera capture to turn everyday objects and texts into visual “stickers” and flashcards with AI definitions, integrating photo-memory anchors with spaced-repetition algorithms and open-ended conversational practice.
* **Who are the target users?** Visual learners and expatriates who want to anchor new vocabulary directly to memories of their daily lives and surroundings.
* **How does it address our problem?** It connects vocabulary retention directly to the user's personal environment and photos rather than to abstract textbook examples.
* **What are its limitations for our target users?** It functions primarily as a flashcard and tutoring tool rather than as a context-aware utility assistant. It lacks domain-specific presets, such as automated menu order-form guides or appliance-control explanations, and does not emphasize real-time situational problem-solving.

#### 4. [Naver Papago](https://papago.naver.com/)

* **What does it do?** A dedicated neural machine-translation app featuring image translation, voice-to-voice bidirectional conversation mode, and website translation, optimized primarily for East Asian languages.
* **Who are the target users?** International travelers, business tourists, and foreign residents who need immediate, accurate translation across East Asian language pairs.
* **How does it address our problem?** It delivers high-speed image OCR translation, offline capabilities, and instant bilingual voice translation for on-the-spot transportation or shopping needs.
* **What are its limitations for our target users?** Translation is strictly literal and isolated. It cannot explain what a specific dish actually is, answer clarification questions about a translated item, provide contextual guidance on local procedures, or offer an integrated pipeline for converting encountered translations into bite-sized learning material.

#### 5. [Duolingo](https://www.duolingo.com/)

* **What does it do?** A gamified, curriculum-driven language-learning platform that teaches vocabulary, grammar, and pronunciation through sequential skill trees, bite-sized drills, and streak mechanics.
* **Who are the target users?** Casual and beginner language learners looking for an engaging, structured daily habit.
* **How does it address our problem?** It has a low barrier to entry and builds foundational grammar structures and high-frequency syntax.
* **What are its limitations for our target users?** It has an extremely rigid, one-size-fits-all curriculum. It forces users through irrelevant phrases and artificial scenarios rather than addressing urgent survival needs, such as interpreting an apartment contract, laundry-cycle symbols, or local hawker menus. It offers no utility for instant translation or real-time situational problem-solving.

### Summary

* **What is missing from existing solutions, and how will your idea be different?**

Existing tools are split into three disconnected silos:

1. **Utility-only translation tools ([Papago](https://papago.naver.com/), [Google Translate](https://translate.google.com/)):** Provide fast, isolated translations but offer no situational context, no interactive clarification window, and no retention or learning support.
2. **Dedicated language-learning apps ([Duolingo](https://www.duolingo.com/), [CapWords](https://capwords.app/), [LingoCapture](https://www.lingocapture.com/)):** Focus heavily on long-term acquisition, gamification, or flashcards, requiring significant active effort and failing to solve pressing situational hurdles on the spot.
3. **General conversational LLMs ([ChatGPT](https://chatgpt.com/), [Gemini](https://gemini.google.com/)):** Can provide context and explanations but suffer from prompt fatigue, input friction, a lack of specialized visual presets, and poorly organized history retrieval.

**Our Key Differentiators:**

* **Zero-Prompt Preset Modes:** Preconfigured multimodal pipelines tailored for frequent expatriate situations, such as Restaurant Menu Breakdown, Appliance Instructions, and Street Transit Dialogue, that bypass repetitive prompt engineering.
* **Dual-Layer Delivery (Action First, Clarification Second):** Delivers instantaneous visual comprehension upfront, paired with an embedded follow-up dialogue thread for exploring nuances, such as “Is this spicy?” or “Which button is the spin cycle?”
* **Passive-to-Active Micro-Learning Bridge:** Automatically indexes real-world queries into a contextual archive, converting urgent daily encounters into targeted, high-retention survival phrases without forcing users into lengthy textbook curricula.

## Initial Human-AI Interaction Concept

### What will your system do?

The system acts as a situational co-pilot. It ingests multimodal input, such as photos of menus and appliances or captured audio of street directions; classifies or accepts preset situational intents; provides instant, culturally and contextually enriched translations; maintains an ongoing contextual clarification thread; and automatically curates high-utility survival vocabulary into an accessible personal knowledge base.

### What will the user do?

**1. Capture the input and choose how the AI should help.** The app opens directly on the camera (Figure 1), so the user can take a photo of a menu, sign, or set of instructions right away. The user can also switch to Text, Voice, or Talk (live conversation) input, or select a photo from the gallery. In the top-left menu (Figure 2), the user selects a quick preset scenario such as *Just translate*, *What should I do?*, *Recommend for me*, or *Help me say it*, or writes a custom prompt. By default, *Auto* lets the AI detect the situation itself.

![Home screen with camera](milestone1/fig/home-camera-first.png){width=200px}
![Help mode menu](milestone1/fig/home-help-mode-menu-open.png){width=200px}

**2. Read the translation and explanation.** The user receives the direct translation and a contextual explanation in a single view (Figure 3). The AI gives the result a title and context tags, such as place type, location, and personal constraints such as *Vegetarian*. Original names are kept next to the translation, together with pinyin and a short explanation of each item. The user can copy the result, listen to it, or retry.

**3. Ask follow-up questions.** Below the translation, there is a separate follow-up section (Figure 4). The user asks questions via text or voice or taps a suggested question. The translation can be collapsed to provide more space for the answers and opened again at any time.

![Translation result](milestone1/fig/result-translation.png){width=200px}
![Follow-up questions](milestone1/fig/result-follow-up-questions.png){width=200px}

**4. Save the result for later.** With one tap, the user saves the entire generated output (Figure 5). The AI suggests a name and a collection, and the user can change them, add a tag, and choose whether the new words should be added to Learn.

**5. Tell the AI about themselves.** In the profile (Figure 6), the user fills in basic information, such as nationality, age, native language, and target language, as well as a free-text note about themselves. The user decides which contextual information the AI may use, such as location and time of day, and can see and delete what the AI has remembered about them.

![Save to collection](milestone1/fig/result-save-to-collection.png){width=200px}
![Profile and personalization](milestone1/fig/profile-personalization.png){width=200px}

**6. Practice when they want to.** On the Learn screen (Figure 7), the user only chooses how long to practice and, optionally, a focus based on their saved items, such as *Laundry room*. The system adjusts the difficulty automatically. The practice session (Figure 8) shows simple flashcards with the word, pinyin, audio, the translation, and where the word came from. The user answers *Again* or *Got it*.

![Learn screen](milestone1/fig/learn-start-practice.png){width=200px}
![Practice session](milestone1/fig/learn-practice-session.png){width=200px}

### What will the AI do?

* **Vision-Language Analysis:** Parse complex visual layouts, such as multi-column menus and machine control panels, and provide semantic, culturally grounded translations rather than literal word substitutions.
* **Contextual Co-Pilot:** Retain the interaction context, such as the current menu and user preferences, to answer follow-up questions accurately without requiring the user to repeat the prompt.
* **Adaptive Distillation:** Identify core recurring keywords from user interactions and synthesize them into bite-sized, spaced-repetition micro-exercises.

### How will the user and AI interact or collaborate?

* **Initiation:** The user initiates an interaction with minimal effort, such as a single photo click under a preset scenario like “Restaurant Order Form.”
* **Proactive Grounding:** The AI renders an annotated visual overlay highlighting key elements, such as distinguishing dish categories and identifying temperature knobs, alongside a plain-language briefing.
* **Collaborative Inquiry:** The user investigates specific uncertainties through a persistent bottom-sheet chat drawer.
* **Implicit Personalization:** The AI updates the user's localized profile based on translated encounters, ensuring that future translations prioritize the user's learned proficiency and personal constraints.

### What AI capabilities do you currently expect to use?

* **Vision-Language Models (VLMs / Multimodal LLMs):** For combined high-accuracy visual parsing, scene-text comprehension, and culturally aware contextual explanations.
* **Automatic Speech Recognition (ASR) & Speech-to-Text (STT):** For real-time, low-latency audio capture during face-to-face transportation or street encounters.
* **Text-to-Speech (TTS):** To vocalize local pronunciation and generate native phrasing for user playback.
* **Embeddings & Vector Retrieval (RAG):** To index and retrieve previous user scans, past explanations, and localized vocabulary for contextual memory and spaced review.

## Workflow chart

```mermaid
flowchart TD
 J[User: choose mode] -->|Translation Mode| A[User: take a photo]
 J -->|Practice Mode| K[User: Practice]
 J -->|Setting| M[User: Personalization]
 A --> H[User: Choose just translate / what should do / help / ...]
 H --> B[AI: Translation]
 B --> C[User: Read]
 C -->|Ask Follow-up Questions| L[AI: Generate answers]
 L -->|Display| C
 C --> D{Choose what happens next}
 D -->|Use once| E[AI: Not save]
 D -->|Practice later| G[AI: Create practice dataset]
 M -->|Modify Dataset| G
 G --> K
 K --> I[User feedback, correction, or removal]
 I --> K