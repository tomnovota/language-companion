"""Narration of the demo video: one line per entry, spoken by OpenAI TTS.

Every line describes footage that is really in the clips (see ../script.md); the AI answers it
mentions are the ones the app showed while recording.
Run voice.py to (re)generate the audio; unchanged lines are not generated again.
"""

LINES = {
    # 1. The problem
    "intro1": "Breakfast in Taipei.",
    "intro2": "And the whole menu is in Chinese.",
    # 2. What people use today
    "gem1": "A chatbot like Gemini can help. But first, you write the prompt yourself,",
    "gem2": "add the photos one by one,",
    "gem3": "and scroll through a long wall of text to find what's actually for you.",
    "gt1": "Google Translate swaps the words right on the photo,",
    "gt2": "but one photo at a time, cramped, and nothing is kept for later.",
    "gap": "And learning the language? That happens in yet another app.",
    # 3. The solution
    "sol": "Language Companion: help now, ready for next time.",
    "set1": "It starts with you.",
    "set2": "Your languages, your level,",
    "set3": "and anything that matters, like being lactose intolerant.",
    # 4. Demo: the menu
    "tr1": "Back at the counter. Four photos, no typing.",
    "tr2": "No prompt to write: just pick a mode.",
    "tr3": "All four photos are read at once.",
    "tr4": "The answer streams in, laid out like the menu itself. Tap any line to see the original, and hear it.",
    "tr5": "Each photo keeps its own page, with every price exactly as written.",
    "tips": "And the tips are about you: skip the cheese and the milk tea, take the soy milk, and just point and say: I want this one.",
    "fu1": "Not sure what something is? Just ask.",
    "fu2": "The answer builds on this menu, in plain words.",
    # 5. Conversate
    "conv1": "Need to talk to someone? Conversate turns your words into a polite question, with how to say it.",
    "conv2": "Their answer comes back in your language, with a tip on what to ask next.",
    # 6. Saved
    "his1": "Everything is kept. Every menu you translated is saved, with its photos,",
    "his2": "and you can sort it into your own categories, like Restaurant.",
    "his3": "Your conversations are saved too, ready to look back at.",
    # 7. Learning
    "les1": "Later, a lesson is waiting, made from that same breakfast menu.",
    "les2": "It starts with a few short phrases you can use anywhere.",
    "les3": "A quick warm-up,",
    "les4": "then a breakfast shop to practise in, with a menu like the one you saw,",
    "les5": "and small tasks, like finding the soy milk,",
    "les6": "or ordering a whole breakfast on a budget.",
    "les7": "The phrases stay with you as cards, ready for the next time you're in the queue.",
    # 8. Closing
    "end1": "No prompts to write.",
    "end2": "Translations that know who you are.",
    "end3": "A result screen that's clear at a glance, with follow-up questions built in.",
    "end4": "Lessons made from what you really met.",
    "end5": "And an AI that's kept on track, with a memory you can read and change.",
    "end6": "Language Companion. Help now, ready for next time.",
}

VOICE = "sage"
INSTRUCTIONS = (
    "Narrator of a short product demo video. Neutral, calm, warm and clear, like a modern tech explainer. "
    "Moderate pace, natural pauses at commas, no exaggerated excitement."
)
