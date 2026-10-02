
## Personalized Duolingo-like language learning app
A personalized Duolingo-like language learning app that helps international students learn practical local vocabulary and expressions from real-world objects, signs, menus, and everyday situations around them.

### Problem

International students often need to learn local language expressions that are directly connected to daily life, such as food names on menus, signs in public spaces, apartment notices, school announcements, transportation instructions, or phrases used in stores and restaurants. However, many language learning apps teach general vocabulary and grammar that may not match the learner's immediate environment.

Traditional language learning materials can also be disconnected from real-life language use. Textbooks and app lessons often introduce standardized words, scripted dialogues, or generic travel phrases, while students encounter local slang, shortened expressions, handwritten signs, culturally specific food names, and situation-dependent wording in daily life. This gap makes it difficult for learners to transfer what they study into practical communication.

### Target Users

The target users are international students living in a country where they are still learning the local language. This could include:

- Exchange students
- Degree-seeking international students
- Recently arrived foreign students
- Students who can handle basic textbook language but struggle with local everyday vocabulary

## Initial Human-AI Interaction Concept

### What the System Will Do

The system allows users to take a photo of local text or objects, such as a menu, sign, poster, or shop label. It extracts the text, identifies important vocabulary, explains the meaning in context, and generates short practice exercises based on the user's level and learning history.

### What the User Will Do

The user will:

- Take or upload a photo from their daily environment
- Select which words or phrases they want to learn
- Review explanations and example sentences
- Complete short exercises generated from the real-world content
- Practice a mini-dialogue related to the situation
- Save useful vocabulary for later review

### What the AI Will Do

The AI will:

- Recognize text from the image
- Infer the situation or context of the image
- Identify useful local vocabulary and expressions
- Explain meanings at the user's language level
- Generate personalized exercises
- Create short role-play conversations based on the situation
- Track what the user has learned and reuse difficult words later

### Human-AI Collaboration

The user provides real-world context by taking photos and selecting what they care about. The AI interprets the material, explains it, and transforms it into practice. The interaction is collaborative because the user guides what is personally relevant, while the AI helps structure that material into learnable content.

### Expected AI Capabilities

- OCR for extracting text from images
- Vision-language model for understanding visual context
- Large language model for explanations and exercise generation
- Personalization based on language level and learning history
- Possibly spaced repetition for long-term review


## Competitive Analysis / Related Work

### Duolingo / Duolingo Max

Duolingo provides structured language lessons and uses AI to personalize learning activities. Duolingo Max also includes AI-powered features such as Roleplay and Explain My Answer. According to Duolingo, Roleplay lets learners have back-and-forth conversations with characters, with prompts designed to keep the interaction focused on language learning.

**Limitation for our target scenario:** Duolingo is strong for structured lessons and controlled practice, but the learning content is not usually generated from the learner's immediate physical environment. If an international student sees a menu, campus notice, or local sign, Duolingo does not directly transform that real-world material into a personalized lesson.

Source: https://blog.duolingo.com/chatbot-language-practice/

### Google Translate Camera / Google Lens

Google Translate supports camera-based image translation. Users can point their camera at text, translate images, select parts of the image text, copy translated text, listen to it, or send it to Translate Home for more information.

**Limitation for our target scenario:** This is highly useful for immediate comprehension, but it is primarily a translation tool. It helps users understand the current text, but it does not strongly support long-term learning, repeated practice, vocabulary review, or scenario-based speaking exercises based on the captured material.

Source: https://support.google.com/translate/answer/6142483

### LL Vocabulary

LL Vocabulary is a close existing product. It lets users scan real-world text such as books, signs, menus, documents, and screenshots; tap unknown words for translations with context and examples; save words into a personal vocabulary list; and practice through flashcards, quizzes, writing, sentence exercises, and smart repetition.

**Limitation for our target scenario:** LL Vocabulary already covers the "scan real-world text and learn vocabulary" direction, so our project needs a clearer niche. Our proposed difference is to focus less on general word capture and more on situated survival language for international students: understanding local menus, signs, campus notices, and service encounters, then turning them into short role-play tasks and culturally appropriate expressions.

Source: https://www.llvocabulary.com/

### LingoCapture

LingoCapture is another very close competitor. Its app description says it uses AI, augmented reality, situational practice, CEFR-based learning, personal vocabulary, real-world scenarios, games, and AI actors for conversation practice. It specifically describes pointing the camera at objects or signs and turning the environment into lessons.

**Limitation for our target scenario:** LingoCapture appears broad and travel-oriented, covering many languages and scenarios. Our opportunity is to narrow the design around a specific user group and local environment, such as international students in Taiwan learning Mandarin for restaurants, campus life, shopping, and transportation. This narrower scope may support more precise vocabulary selection, cultural notes, and locally relevant dialogue practice.

Source: https://play.google.com/store/apps/details?id=com.lingocapture.app

### Memrise

Memrise emphasizes learning useful words and phrases through videos of real native speakers. It focuses on helping learners understand authentic speech, hear natural accents, and practice sounding more like locals. It also describes smart review and private AI practice.

**Limitation for our target scenario:** Memrise provides authentic language input, but the content is still mostly pre-designed. It does not primarily start from the user's own daily surroundings, such as a menu or notice they just encountered. Our concept uses the user's environment as the lesson source.

Source: https://www.memrise.com/

### Speak Tutor

Speak Tutor is an AI language coach that lets users ask questions about grammar, vocabulary, or pronunciation, practice real-life conversations, play word games, and create personalized speaking lessons. It adapts to the learner's level based on learning activity.

**Limitation for our target scenario:** Speak Tutor is strong for conversational practice and personalized speaking lessons, but it is not mainly designed around visual capture of real-world local text. Our concept begins with a physical artifact from the learner's daily life, then generates practice from that concrete context.

Source: https://help.speak.com/en/articles/11396739-what-is-speak-tutor

### Anki

Anki is a powerful flashcard system. It helps users spend more time on difficult material and less on what they already know. It supports media in cards and schedules reviews based on recall.

**Limitation for our target scenario:** Anki is excellent for memory and spaced repetition, but it requires users to create or import their own cards. It does not automatically understand a learner's real-world context, extract useful local expressions, or generate interactive practice from a menu or sign.

Source: https://apps.ankiweb.net/

### Related Research: Context-Aware Mobile Language Learning

Prior research on mobile language learning argues that mobile devices can support spontaneous learning across real-world contexts. One context-aware language learning prototype, CoLaLe, used location-based triggers to connect vocabulary learning sessions to places such as home, university, and restaurants. This supports the idea that language learning can become more relevant when connected to the learner's actual environment.

**Limitation for our target scenario:** The research supports context-aware learning, but older prototypes often relied on predefined locations and vocabulary sessions. With modern OCR, vision-language models, and LLMs, our system can use the specific real-world content captured by the learner rather than only triggering pre-authored lessons.

Source: https://files.eric.ed.gov/fulltext/ED562096.pdf

### Gap in Existing Solutions

Existing tools cover parts of the problem: Duolingo offers structured lessons and AI role-play; Google Translate offers fast camera translation; LL Vocabulary and LingoCapture connect real-world input with vocabulary learning; Memrise provides authentic native-speaker examples; Speak supports AI conversation practice; and Anki supports long-term review.

The remaining opportunity is to design a focused Human-AI interaction for international students who need local, situated, and immediately useful language practice. Instead of only translating text or saving vocabulary, the system should help users understand the situation, choose what is worth learning, practice realistic dialogue, and review words that are personally relevant to their daily life.
