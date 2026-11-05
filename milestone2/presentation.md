## Presentation

- 10-12 minutes

### 1. Motivation and Problem
- 1.5min

What problem are you addressing?
Who are the target users?
Why does this problem matter?
What key insight from Milestone 1 motivates your current direction?


Target users:
- exchange students
- expats
- travelers

Problem:
- when you start living in foreign country without knowing the language, you need help with:
  - understanding menus in restaurant
  - understanding washing machine instructions
  - understanding signs on a street
  - getting help with directions
  - ordering food
- to improve over time, you need to practice relevant vocabulary and phrases

Current solutions:
- translate: Google Translate or DeepL
  - limitations: no contextual understanding, no tips or follow-up help
- to start understanding a foreign language yourself: DuoLingo
  - limitations: low relevance vocabulary and phrases
- general-purpose AI chatbots: ChatGPT, Gemini
  - limitations: need to explain needs of user every time (translate, get help, learn), long and complex responses

### 2. Goal
- 1.5min

What is the system trying to help the user accomplish?
What are the core features?
What are you focusing on for this PoC?
If your direction has changed since Milestone 1, briefly explain what changed and why.

- provide users with easy-to-use, context-aware translation and follow-up support for real-world situations
- provide users with personalized vocabulary and phrase practice based on their real-world encounters

- focus on:
  - fast-to-use translate interface
  - clear translation and practical advice
  - context-awareness
  - personalization

### 3. Key User Flow and Demonstration
- 5min

What does the user see and do?
Where does AI enter the interaction?
What happens after the AI responds?
How can the user refine, correct, accept, reject, or continue the interaction?

AI:
1. provides translation and practical advice
2. facilitates follow-up conversation
3. picks relevant vocabulary and phrases for practice

Demo:
- A user sets a profile information, photographs a menu, receives a translation and ordering help, asks a follow-up question, closes and reopens the app, and practices phrases generated from that encounter.

### 4. Role of AI and Technical Approach
- 2min

What exactly does the AI do?
Why is AI needed for this task?
What model or AI capability do you currently plan to use?
How do you expect to control or steer its behavior?

discuss prompting, context, structured outputs, RAG, tools, memory, model adaptation

### 5. Current Limitations and Next Steps
- 1 min

What is still missing from the PoC?
What is currently the biggest technical or interaction-design uncertainty?
What will you work on next?

- speed up response time
- improve saved encounters screen
  - enable users to categorize encounters
  - filter options
- add speech-to-text input for translation
- add text-to-speech output for translation
- add offline functionality
- expand the language learning component

### 6. Summary
