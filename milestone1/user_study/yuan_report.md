# User Research
## User Information.
- **Background.**	An international student who recently moved to Canada to begin a PhD.
- **Relevance.** He is adapting to everyday life and social interactions in a new country.

## Questions and Responses
1. ***How do you perform the activity now?***
   
   He currently seeks language assistance in daily life.
   For everyday situations, such as understanding bus-stop information, washing-machine instructions, or banking procedures, he consults Gemini or ChatGPT for translation and explanation.
   For social activities, he finds opportunities through departmental events, such as tea gatherings, university webpages, and university emails.
   He decides whether to attend based on his interest.
   
2. ***What tools do you use?***
   
   He uses Gemini and ChatGPT for everyday questions, translations, and explanations.
   He appreciates Gemini’s speed when dealing with small practical problems.
   He also use then to filter some activities from university websites and university emails.
   For research, he mainly uses GPT and Codex to boost his research efficiency.
   
3. ***What difficulties do you face?***

   Language barriers can reduce his willingness to speak.
   He also finds that some people around him discuss interests and topics with which he is unfamiliar, such as football or motor racing.
   Even when translation is available, unfamiliar subject matter can make it difficult to contribute to the conversation.
   He also mentioned the uncertainty about local customs and appropriate wording.
   For example, certain words may be offensive for the Black people.
   
4. ***What do you currently do, and how do you accomplish the task we want to support?***

   For practical tasks, he uses an AI assistant to obtain enough understanding to handle the immediate situation.
   His priority is to resolve the question, rather than necessarily retain all the vocabulary involved.
   For social interaction, knowing the literal meaning of words does not necessarily give him enough background knowledge or confidence to participate.
   
5. ***What do you like about your current approach?***

   He appreciates the speed and convenience of immediate assistance through Gemini.
   He feels that many small daily questions can be handled quickly.

6. ***What tools or software do you use, and how do they fit into your workflow?***

    He treats Gemini and ChatGPT as on-demand practical assistants.
    They are consulted when he encounters something he does not understand or needs explained.
    He also use them to filter some events from university webpages and emails.
    
7. ***What are the most difficult, frustrating, or time-consuming parts?***

   The combination of language barriers, unfamiliar topics, and differences in interests that make conversations harder to enter or maintain.
   These difficulties reduce his willingness to speak and make interaction feel intimidating.
   This also happens in his lab.
   It will take lots of time to deliver an idea to others.
   
8. ***How do you currently deal with these difficulties? Do you have any workarounds?***

   For everyday problems, he relies on Gemini or ChatGPT rather than trying to learn every unfamiliar word or instruction in advance.
   For finding activities, he uses AI to filter existing university and departmental information channels.
   For social difficulties, he did not specify workaround.
   
9. ***What would you like to improve? What would make the activity easier or better?***

    He has two considerations.
    First, any new tool should preserve the convenience he already experiences.
    If every translation requires to be saved, reviewed, or studied, this could conflict with his goal of quickly completing an everyday task.
    Second, his social difficulties suggest a possible need for assistance beyond literal translation.
    For example, understanding an unfamiliar topic or finding a natural way to ask a follow-up question.
    
10. ***Would the initial idea be useful? Why or why not? What would you change?***

    No, if everything is included in learning.
    If the users can have freedom to choose which content should be included in the learning pool, this may be a good idea.

## Summary of Findngs.

1. ***Existing AI assistants already meet many of immediate practical needs.***

   He uses Gemini and ChatGPT to handle everyday questions and translations, and he values their convenience and efficiency.
   
2. ***Social participation can require more than knowing the translated words.***

   His difficulties include unfamiliar conversation topics, differences in interests, and uncertainty about how to participate.
   Literal translation or learning alone may not address all of these concerns.
   
3. ***Remembering information and learning language are different goals.***

   A translation request may be a one-time practical need.
   Automatically treating every request as a vocabulary-learning task could be inappropriate.
   Specifically, he might want to find a translated instruction again without wanting to memorize its wording.
   Alternatively, he might also want to practice a useful phrase so that he can use it repeatedly.

In summary, this interview suggests that we can revise our app to ***every translation may contain useful learning material, but the user decides whether to learn it***.
Otherwise, the app should preserve its convenience and efficiency.

# Competitive Analysis
## Similar Product.
1. ***[Gemini](https://gemini.google.com/)***
   - **What does it do?**
  
     It is an AI assistant that supports questions, explanations, writing, planning, and learning activities.
     Users can upload photographs and documents and ask questions about their content.
     Gemini Live also supports back-and-forth voice conversations.
     
   - **Who is it designed for?**
  
     Gemini help people with everyday questions, work, and studying.
     It also provides student-oriented features for understanding course materials and generating personalized study resources.
     
   - **How does it address our problem?**
  
     Take the interviewer as an example, it helps him to understand practical matters such as bus-stop information, washing-machine instructions, and banking procedures.
     Gemini already supports parts of our problem statement: helping users complete an immediate task.
     
   - **Why is it limited for our target users or scenario?**
  
     It does not establish a process that distinguishes individual everyday queries intended only for immediate assistance, saved reference, or future language practice.
     It also does not have an item-level language-learning mechanism such as “keep this translated instruction for reference, but never include it in my practice.”
     Furthermore, its memory requires a personal Google account and the relevant activity setting.
     It is not available through work or school accounts.
   
2. ***[SnapVerbo](https://snapverbo.com/)***
   - **What does it do?**
  
     It is a language learning app based on everyday life.
     Users can photograph written material, import screenshots, share text from other applications, or type a word or phrase.
     They can select text to obtain a translation or definition and listen to it read aloud.
     It also provides flashcards.
     Users rate how well they remember an item, and the review schedule changes accordingly.
     
   - **Who is it designed for?**
  
     It targets language learners who want to learn from written material without losing the connection between a word and where they encountered it.
     
   - **How does it address our problem?**
  
     This addresses the idea of making language learning relevant to what a person encounters in daily life.
     It also gives users control over which vocabulary they save.
     
   - **Why is it limited for our target users or scenario?**
  
     The flashcards only display saved expressions and meaning of the words, then ask users to rate recall.
     It does not combine selected experiences into new, multi-turn role-play exercises.
     Furthermore, it does not stablish a separate category for practical information that should remain searchable but excluded from practice.
     Finally, the interface is English-only, and it works best with Latin-alphabet languages and Chinese.


## Summary.
1. ***What is missing from existing solutions?***

   As mentioned above, current existing apps do not mainly help people to adapting new environments.
   This requires both convenience and repeated learnable materials.
   Especially for the latter one, this includes commonly-used volcabs, local customs and so on.
     
2. ***How will your idea be different?***

   I propose that our app can
   - Provide translation and necessary explanation without requiring the user to save content or begin a learning activity.
   - Save the selected information and its context while keeping it separate from practice material.
   - Use the user-approved content to generate short, relevant practice, such as recalling useful phrases or participating in a simulated conversation.
