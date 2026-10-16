# Topic: Language Companion

- category: Language or Skill Learning

## Workflow

User goal → User action → AI input → AI behavior → System output → User response

Translate a real-world situation → understand the translation and what to do → ask a follow-up question → automatically collect useful phrases and remember scenario → practice personalized vocabulary and phrases.

## Technical Design

### Interface

- Profile screen
  - Essential settings:
    - Native language
    - Language being learned
    - Destination country
    - Reason for staying
    - Language level
  - Optional settings:
    - Nationality
    - Age
    - Occupation
    - Short personal note (allergies, what university you study at, etc.)
    - Feedback to the system, to improve the AI's performance
- Translate screen
  - input type
    - take/select photos
    - type text
  - scenario
    - auto
    - new
    - explain menu and help order
    - step-by-step instructions
    - shopping

  - Result screen
    - direct translation
    - practical advice for the situation
    - conversation thread for follow-up questions

  - History screen
    - chronological list of encounters, with a title, scenario, and date
    - tapping an encounter reopens its translation screen

- Learn screen
  - flash cards for vocabulary and phrases
    - target-language phrase
    - reveal meaning and pronunciation
    - show its relation to previous encounters or profile information
    - user chooses again or marks as learned

### Tech Stack

- responsive web-app
- development: WSL Ubuntu on Windows 11
- device: web browser on Android phone
