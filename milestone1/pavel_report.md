## User Study

**Participant:** 24 years old, from Germany, has lived in Taiwan for one month, does not speak Chinese.


1. **Current approach** - When you need to understand something in Chinese, what do you usually do?
-> To translate Chinese into English, the participant mainly uses LLMs. He usually sends a photo, because he cannot type Chinese characters on his phone keyboard and a photo is also the fastest option.

2. **Tools and workflow** - Which apps do you use for translating or learning Chinese, and when do you use them during your day?
-> He mainly uses Gemini and Claude. He uses them whenever he needs to translate written information, and sometimes to translate a sentence when he needs to talk with locals. To learn Chinese, he used Duolingo for a short time.

3. **Main difficulties** - What is the most difficult or frustrating part when you try to understand or communicate in Chinese?
-> He uses these apps very often in daily life, and the whole process feels slow. He has to write a prompt every time, so to save time he just writes "translate". This often leads to unwanted results. For example, the LLM translates a menu but removes the original Chinese names, so when he wants to order, he has to search for the right item or ask the LLM again. Another problem is that he often translates the same things repeatedly, such as the menu of a breakfast restaurant he visits regularly, and he would like to save the translation and open it again quickly. Finally, he does not learn the local language at all and fully depends on the app, which he regrets.

4. **Workarounds** - When the translation is not enough, how do you solve it? Do you have any tricks?
-> He tried to keep a separate LLM chat with saved menu translations, but the chat quickly became long and messy, so it did not help much. He also tried Duolingo, but it teaches words he rarely uses in real life. At the moment, he has no effective solution for most of these problems.

5. **Desired improvements** - What would make translating or learning the local language easier for you?
-> Above all, he wants the app to be as fast and simple as possible. He would like quick access to the camera, which is his main input method, and ideally the option to choose the default input method. He wants a fast and clear way to save and access frequently used words, word sets and whole translated menus. He would also like to set a basic custom prompt that adjusts how translations are done, and to learn the words over time, for example with Anki-style flashcards.

6. **Feedback on our idea**
-> The participant said our app would clearly help him, as long as it is fast enough. He often translates small things on the street and does not want to wait long for an LLM response. Saving words is exactly what he is looking for, but he wants to sort and filter the saved items. He would also like to categorize them, for example as a "fun fact" word, a word to actively practice, or a full translated menu. He likes that the app uses the full context, including information about the user. He would not use grammar lessons, and mainly wants help with basic "survival" translation.

***Key findings and design implications:***
Speed matters most, so translation should be one tap away, with the camera opening by default and no prompting needed. Translations must keep the original text next to the translation, such as Chinese dish names, so the user can show or say what they want to order. Saved translations need a clear structure, allowing users to save, sort, filter and categorize words, phrases and whole menus, and to reopen them quickly. Learning should focus on "survival" vocabulary taken from the user's own translations, practiced with flashcards rather than grammar lessons. Finally, the participant values personalization based on context and their profile, but only if it does not slow the app down.

## Competitive Analysis

**CapWords: AI Language Tutor** (https://apps.apple.com/us/app/capwords-ai-photo-vocabulary/id6738896465)

1. **What does it do?**
-> CapWords is a vocabulary learning app built around the camera. The user takes a photo of an object, and the app cuts it out and turns it into a sticker with the Chinese word, the English translation and audio pronunciation. Stickers are saved by date and sorted into predefined categories such as Food & Drinks, Transport & Travel or Technology & Media. The app has four main sections: 
- Capture: taking photos of words
- Speak: conversation practice with an AI buddy called Capi
- Review: flashcard practice with spaced repetition, a daily streak and "Got it / Needs review" results
- Profile: settings, personalization answers and subscription. It also offers a home screen widget and daily learning reminders.


2. **Who is it designed for?**
-> It is designed for language learners who want to learn vocabulary from their everyday surroundings rather than from textbooks. During onboarding, the app asks for the user's name, gender, main motivation, current level from A0 to C2, where they get stuck when speaking, and what made learning hard before. The user can also choose a voice and a buddy with a personality, such as a "strict examiner". The app is available only on iOS, costs about 15 USD per year, and won the Apple Design Award 2025.

3. **How does it address the problem?**
-> Learning material comes from the user's own life, so the vocabulary is more personal than in a fixed course. The app also tries to bring real context into practice: with the user's permission, the buddy uses the user's city, local weather and selected Apple Health data to make conversations feel closer to their real day. The app is visually very polished and easy to navigate.

4. **Why is it limited for our users?**
-> CapWords is a learning app, not a translator. It recognizes objects and single words, but it does not help the user in the moment, for example by translating a whole menu while keeping the original Chinese names, or by explaining how to order or how to use a washing machine. It uses the user's context (location, weather, health) only to personalize practice conversations, not to help in a real situation. Saved words can be sorted only by date and by predefined categories, so the user cannot create their own collections, such as a saved menu of a favorite restaurant. The app is also very limited in language support, offering only about 15 languages, so many international students cannot use it for the language of the country they moved to. In our test, the app also used Simplified Chinese characters and mainland vocabulary, which makes it less suitable for users living in Taiwan. We also noticed two visual bugs within the first five minutes of use.

**Naver Papago** (https://apps.apple.com/us/app/naver-papago-ai-translator/id1147874819)

1. **What does it do?**
-> Papago is a translation app made by the Korean company Naver. The home screen offers a text field and separate tiles for each input type: voice, conversation, image and document. Image translation can either replace the text directly on the photo ("Text on Img") or show a list of the recognized text lines with their translations, and the user can select text on the photo with a finger and move it to the text translator. For photos of objects, an experimental "AI Briefing" describes the recognized product and lists its sources. The side menu adds a translation history and favorites, a glossary of custom terms, website translation, offline translation, a phrasebook sorted by situations and pre-made word cards sorted by topic.

2. **Who is it designed for?**
-> It is designed mainly for travelers and everyday users who need to translate between Korean and other languages. It supports only about 12 languages, and many learning features, such as the phrasebook and word cards, are built around Korean. Papago Plus version is offered as an "enhanced business translator" with larger glossaries.

3. **How does it address the problem?**
-> It gives fast translation with many input options, so the user can translate menus, signs or conversations in one app. The list view in image translation keeps the original text next to each translated line, and the phrasebook offers ready-made sentences for common situations such as ordering or paying in a restaurant. The glossary allows some personalization by fixing how specific terms are translated.

4. **Why is it limited for our users?**
-> Papago translates text, but it does not help the user understand the situation. When we translated a Chinese restaurant menu with "Text on Img", the original Chinese names were replaced by English, and many items were translated literally or incorrectly, so the user would still not know what to order or how to say it. AI Briefing explains products, but it does not guide the user through a task such as ordering food or using a washing machine. All learning features (phrasebook, word cards) are pre-made and the same for everyone, and the glossary must be filled in manually, so nothing is personalized based on the user's own translations or profile. Saved translations exist only as a simple history and favorites list, without categories or collections. The home screen shows all input types by default, although most users rely on only one or two of them. Overall, the app feels outdated: word cards had to be downloaded separately, logging in made no visible difference, and website translation from Chinese to English did not work in our test.

***Summary:***
Existing apps either translate in the moment  or teach vocabulary from photos, but none of them connects the two. Papago translates text without explaining the situation and offers only pre-made learning content, while CapWords personalizes learning but does not help the user in a real situation. Our app will combine fast, context-aware help with real-life tasks, such as ordering from a menu while keeping the original names, with personalized practice generated automatically from the user's own saved translations and profile.
