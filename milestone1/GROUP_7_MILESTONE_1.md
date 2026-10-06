# Topic: Language Companion

## Motivation

Language apps are often teaching general vocabulary and grammar. However, each person has unique language needs for their life and for that, they need to learn specific words and phrases rather than general ones. People that just started living in a new country need to learn language fast, most importantly the part of language that is relevant to their daily life. They often need help translating restaurant menus, signs, navigating public transportation, or understanding washing machine manuals. Users often use translation apps and chatbots to get help, effectively separating the translation and learning process.The specific vocabulary for language learning and practise may be derived from the situations that the person encounters.

### Problem statement

Personalize language learning and make it more effective using information from the user's previous translations and other contextual information. Aim is to provide relevant vocabulary and phrases for specific user's lifestyle. Further goal is to improve translation process by providing more insight for the translated input by making the translation iself context-aware and enabling conversation window for the user to get further clarification and space for asking additional questions. To make the translation process more convenient, frequent scenarios such as restaurant menu are pre-defined, so that user doesn't need to ask manually for translation of these scenarios. On top of that, the system will enable the user to save the translation and further explanation for future use.

### Target users

International students and expatriates who just moved to a new country and need to start living in a foreign environment and and need to learn the local language effectively.

### Situation description

International student moves to foreign country and have a problem understanding the menu in a restaurant. He needs to translate the menu and understand how to order, what types of food are provided, and how to fill the order form. Context-aware translation and further explanation are required for him to understand it and be able to order. Later, washing machine instructions are also needed to be translated and further explained. Student also needs help from locals with finding a bust stop. For that scenario, speech transation is needed to help him communicate with locals.

When he start learning the language on a mobile app to be able to manage these situations on his own, he needs to learn the vocabulary and phrases that are relevant to his daily life. Mainstream language learning apps are not providing this kind of personalized learning experience and it takes a huge amount of time until the relevant vocabulary and phrases are learned.

### Worth discussion

1. Avoiding unnecessary vocabulary and phrases during the language learning process.
2. Faster and direct language learning.
3. Faster and more convenient translation process for specific situations.

## User Research

**Currently used tools:**

Duolingo, ChatGPT, Gemini

**How is the problem addressed now?:**

The people in our study are not generally interested in learning the language well. Rather, they are interested in getting the translation done and understanding the situations they encounter. To achieve this, they are using mostly chatbots, mainly ChatGPT and Gemini. They write a prompt asking for translation and further explanation. They tried language learning apps in the past, but they are not attractive for them due to small focus on the relevant vocabulary and phrases for their daily life. Translation apps do not provide context-aware translation, resulting in a poor quality of the translation. The translation also lack possibility of asking additional questions about the translated input.

**What they like and do not like about current approach:**

Regarding the translation process and helping understand the situations they encounter, users generally praise the speed and convenience of immediate assistance from chatbots.

What they dislike is writing similar prompts each time for situations they encounter regularly. This leads to simplifed prompts and poorer quality translations.

They also dislike that they cannot ask additional questions about the translated input in the mainstream translation apps.

Big issue is accessing previously translated input and further explanation for future use. Mainstream translation apps do not provide this feature. On the other hand, chatbots serve for other purposes so finding the previous translations is time-consuming.

Regarding language learning, they do not even use language learning apps because they are not providing only the basic relevant vocabulary and phrases for their daily life.

**Opinion about the solution proposed:**

Based on the survey, the proposed solution addresses problems that users face in their daily life. If the app is simple and fast enough, users would be interested in using it as alternative to mainstream chatbots and translation apps. The language learning part of the app is not a priority for them, but they would be interested in trying it if it is simple and fast enough.

## Competitive Analysis

### Similar products

#### 1. LL Vocabulary

* **What does it do?:** Allows users to scan everyday printed texts (signs, menus, documents) using their camera, translate unfamiliar words, and automatically build customizable flashcard decks for spaced-repetition practice.
* **Who are the target users?:** Independent learners, students, and travelers who want to build personalized vocabulary lists directly from physical print media.
* **How does it address our problem?:** It bridges immediate real-world text encounters with personalized vocabulary building, avoiding generic static word lists.
* **What are limitations for our target users?:** It operates strictly as an OCR dictionary and flashcard maker. It does not provide contextual explanations (e.g., explaining cultural food items or appliance settings), does not offer an interactive chat for follow-up questions, and lacks real-time multi-turn voice interaction for navigating daily scenarios.

#### 2. LingoCapture

* **What does it do?:** An AR/AI-based language acquisition app that identifies real-world objects and text via camera capture, generates contextual micro-lessons, and feeds saved captures into conversational AI roleplay scenarios.
* **Who are the target users?:** Gamified self-directed learners who prefer visual, environmental immersion over traditional curriculum drills.
* **How does it address our problem?:** It grounds vocabulary acquisition in physical objects and situational encounters (e.g., café ordering, transit).
* **What are limitations for our target users?:** It is heavily oriented toward language acquisition drills and roleplay games rather than functional, high-utility translation. When a user is in a rush trying to decipher an appliance interface or an intricate dining bill, LingoCapture's multi-step learning loops introduce unnecessary friction compared to immediate situational resolution.

#### 3. CapWords

* **What does it do?:** Uses camera capture to turn everyday objects and texts into visual "stickers" and flashcards with AI definitions, integrating photo memory anchors with spaced-repetition algorithms and open-ended conversational practice.
* **Who are the target users?:** Visual learners and expats who want to anchor new vocabulary directly to memories of their daily life and surroundings.
* **How does it address our problem?:** Connects vocabulary retention directly to the user’s personal environment and photos rather than abstract textbook examples.
* **What are limitations for our target users?:** It functions primarily as a flashcard/tutor tool rather than a context-aware utility assistant. It lacks domain-specific presets (such as automated menu order-form guides or appliance control breakdowns) and does not emphasize rapid situational problem-solving in the moment.

#### 4. Naver Papago

* **What does it do?:** A dedicated neural machine translation app featuring image translation, voice-to-voice bidirectional conversation mode, and website translation, optimized heavily for East Asian languages.
* **Who are the target users?:** International travelers, business tourists, and foreign residents who need immediate, accurate translation across East Asian language pairs.
* **How does it address our problem?:** Delivers high-speed image OCR translation, offline capabilities, and instant bilingual voice translation for on-the-spot transit or shopping hurdles.
* **What are limitations for our target users?:** Translation is strictly literal and isolated. It cannot explain *what* a specific dish actually is, cannot answer clarification questions regarding a translated item, does not provide contextual guidance on local procedures, and offers no integrated pipeline to convert encountered translations into bite-sized learning.

#### 5. Duolingo

* **What does it do?:** A gamified, curriculum-driven language learning platform that teaches vocabulary, grammar, and pronunciation through sequential skill trees, bite-sized drills, and streak mechanics.
* **Who are the target users?:** Casual and beginner language learners looking for an engaging, structured daily habit.
* **How does it address our problem?:** Low barrier to entry; builds foundational grammar structures and high-frequency syntax.
* **What are limitations for our target users?:** Extremely rigid, one-size-fits-all curriculum. It forces users through irrelevant phrases and artificial scenarios rather than addressing urgent survival needs (e.g., interpreting an apartment contract, laundry cycle symbols, or local hawker menus). It offers zero utility for instant translation or real-time situational problem-solving.

---

### Summary

* **What is missing from existing solutions, and how will your idea be different?:**
Existing tools are split into three disconnected silos:
1. **Utility-only translation tools (Papago, Google Translate):** Provide fast, isolated translations but offer zero situational context, no interactive clarification window, and no retention or learning support.
2. **Dedicated language-learning apps (Duolingo, CapWords, LingoCapture):** Focus heavily on long-term acquisition, gamification, or flashcards, requiring high active effort and failing to solve pressing situational hurdles on the spot.
3. **General conversational LLMs (ChatGPT, Gemini) :** Can provide context and explanation, but suffer from prompt fatigue, slow input friction, lack of specialized visual presets, and poorly organized history retrieval.


**Our Key Differentiators:**
* **Zero-Prompt Preset Modes:** Pre-configured multimodal pipelines tailored for frequent expat situations (e.g., Restaurant Menu Breakdown, Appliance Instructions, Street Transit Dialogue) that bypass repetitive prompt engineering.
* **Dual-Layer Delivery (Action First, Clarification Second):** Delivers instantaneous visual comprehension upfront, paired with an embedded follow-up dialogue thread to interrogate nuance ("Is this spicy?", "Which button is the spin cycle?").
* **Passive-to-Active Micro-Learning Bridge:** Automatically indexes real-world queries into a contextual archive, converting urgent daily encounters into targeted, high-retention survival phrases without forcing users into lengthy textbook curriculums.

---

## Initial Human-AI Interaction Concept

### What will your system do?
The system acts as a situational co-pilot. It ingests multimodal input (photos of menus/appliances, captured audio of street directions), classifies or accepts preset situational intents, provides instant culturally and contextually enriched translations, maintains an ongoing contextual clarification thread, and auto-curates high-utility survival vocabulary into an accessible personal knowledge base.

### What will the user do?

**1. Capture the input and choose how the AI should help.** The app opens directly on the camera (Figure 1), so the user can take a photo of a menu, sign or instructions right away. They can also switch to Text, Voice or Talk (live conversation) input, or pick a photo from the gallery. In the top-left menu (Figure 2) the user selects a quick preset scenario such as *Just translate*, *What should I do?*, *Recommend for me* or *Help me say it*, or writes a custom prompt. By default, *Auto* lets the AI detect the situation itself.

<p align="center">
  <img src="fig/Home%20%E2%80%93%20camera%20first.png" width="240" alt="Home screen with camera">
  &nbsp;&nbsp;
  <img src="fig/Home%20%E2%80%93%20help%20mode%20menu%20open.png" width="240" alt="Help mode menu">
</p>
<p align="center"><em>Figure 1: Home screen (camera first). Figure 2: Menu for choosing how the AI should help.</em></p>

**2. Read the translation and explanation.** The user gets the direct translation and a contextual explanation in a single view (Figure 3). The AI gives the result a title and context tags (place type, location, personal constraints such as *Vegetarian*). Original names are kept next to the translation, together with pinyin and a short explanation of each item. The user can copy the result, listen to it, or retry.

**3. Ask follow-up questions.** Below the translation there is a separate follow-up section (Figure 4). The user asks questions via text or voice, or taps a suggested question. The translation can be collapsed so that there is more space for the answers, and opened again at any time.

<p align="center">
  <img src="fig/Result%20%E2%80%93%20translation.png" width="240" alt="Translation result">
  &nbsp;&nbsp;
  <img src="fig/Result%20%E2%80%93%20follow-up%20questions.png" width="240" alt="Follow-up questions">
</p>
<p align="center"><em>Figure 3: Translation result. Figure 4: Follow-up questions with the translation collapsed.</em></p>

**4. Save the result for later.** With one tap the user saves the whole generated output (Figure 5). The AI suggests a name and a collection, and the user can change them, add a tag, and choose whether the new words should be added to Learn.

**5. Tell the AI about themselves.** In the profile (Figure 6) the user fills in basic information (nationality, age, native language, target language) and a free-text note about themselves. They decide which context the AI may use (location, time of day), and they can see and delete what the AI has remembered about them.

<p align="center">
  <img src="fig/Result%20%E2%80%93%20save%20to%20collection.png" width="240" alt="Save to collection">
  &nbsp;&nbsp;
  <img src="fig/Profile%20%E2%80%93%20personalization.png" width="240" alt="Profile and personalization">
</p>
<p align="center"><em>Figure 5: Saving the result to a collection. Figure 6: Profile used for personalization.</em></p>

**6. Practice when they want to.** On the Learn screen (Figure 7) the user only chooses how long to practice and, optionally, a focus taken from their saved items (e.g. *Laundry room*). Difficulty is adjusted automatically by the system. The practice session (Figure 8) shows simple flashcards with the word, pinyin, audio, the translation and where the word came from. The user answers *Again* or *Got it*.

<p align="center">
  <img src="fig/Learn%20%E2%80%93%20start%20practice.png" width="240" alt="Learn screen">
  &nbsp;&nbsp;
  <img src="fig/Learn%20%E2%80%93%20practice%20session.png" width="240" alt="Practice session">
</p>
<p align="center"><em>Figure 7: Learn screen for starting a practice. Figure 8: Practice session with words from the user's own translations.</em></p>

### What will the AI do?
* **Vision-Language Analysis:** Parse complex visual layouts (e.g., multi-column menus, machine control panels) and provide semantic, culturally grounded translations rather than literal word substitutions.
* **Contextual Co-Pilot:** Retain the interaction context (e.g., the current menu and user preferences) to answer follow-up queries accurately without requiring re-prompting.
* **Adaptive Distillation:** Identify core recurring keywords from user interactions and synthesize them into bite-sized, spaced-repetition micro-exercises.

### How will the user and AI interact or collaborate?**
* **Initiation:** The user initiates an interaction with minimal effort (single photo click under a preset scenario like "Restaurant Order Form").
* **Proactive Grounding:** The AI renders an annotated visual overlay highlighting key elements (e.g., distinguishing dish categories, identifying temperature knobs) alongside a plain-language briefing.
* **Collaborative Inquiry:** The user drills down into specific uncertainties through a persistent bottom-sheet chat drawer.
* **Implicit Personalization:** The AI updates the user's localized profile based on translated encounters, ensuring future translations prioritize the user's learned proficiency and personal constraints.

### What AI capabilities do you currently expect to use?**
* **Vision-Language Models (VLMs / Multimodal LLMs):** For combined high-accuracy visual parsing, scene text comprehension, and culturally aware contextual explanations.
* **Automatic Speech Recognition (ASR) & Speech-to-Text (STT):** For real-time, low-latency audio capture during face-to-face transit or street encounters.
* **Text-to-Speech (TTS):** To vocalize local pronunciation and generate native phrasing for user playback.
* **Embeddings & Vector Retrieval (RAG):** To index and retrieve previous user scans, past explanations, and localized vocabulary for contextual memory and spaced review.
