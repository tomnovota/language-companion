# Language Companion

**Group 7 · Human-AI Interaction & Collaboration 2026 · Milestone 3**

Language Companion is a mobile-first web app for people who have just arrived in a country whose language they do not speak. It connects two things that usually live in different apps:

- **Help now:** take photos of a menu, sign, machine or form (or talk to someone with the Conversate chat). The AI translates every line, laid out like the original, and gives a few practical tips that fit you (your level, your diet, what you want to do). No prompt to write: you choose a *prompt mode*.
- **Ready for next time:** an AI agent remembers what you met and what you got wrong, and prepares short lessons from your own day: warm-up games and a simulation of the same situation (a conversation or a document such as a menu).

The report (`GROUP_7_MILESTONE_3_REPORT.pdf`) explains the design, the AI integration and the evaluation. The demo video is `GROUP_7_MILESTONE_3_DEMO.mp4`.

## Key features

| Feature | What the user does | What the AI does |
| --- | --- | --- |
| **Profile** | Sets native and learning language, destination, level, an optional personal note ("lactose intolerant") and a personalisation request ("keep explanations short"). | Gets the profile with every request, so answers fit the person. |
| **Translate** | Takes or picks up to 5 photos (or types text) and picks a prompt mode: *Translate only*, *What should I do?*, *Help me order* or a saved *Custom prompt*. | Streams the text of the scene piece by piece (title, heading, menu item, warning…) with original and translation, keeps prices and numbers exactly as written, and gives at most 3 tips in the form the mode asks for. |
| **Follow-up** | Asks a question about the result (text, voice or an extra photo). | Answers from this encounter, in plain words. |
| **Conversate** | Two-sided chat with a local person; each side types or speaks. | Translates each line, adds pronunciation and a short tip; reads the learner's line aloud. |
| **Saved** | Reopens, stars, categorises or deletes past translations and conversations. | — |
| **Learn** | Swipes through a deck of up to 3 lessons, asks for a lesson ("I have a dentist appointment on Thursday") or removes one with a reason. A lesson = intro of phrases → warm-up mini-games → simulation, with a ✦ Help bubble. Finished phrases become Again / Got it cards. | Plans and writes lessons from the learner's encounters, mistakes and wishes; grades answers and pronunciation; explains on request. |
| **What the app knows about you** | Reads and edits the agent's notebook (*About you*, *Skills*, *Plan*), deletes memories. | A background agent (tool calling, max 8 steps) updates the notebook and memories after lessons, translations and the first app open of the day. |

The interface is available in English, Czech and Traditional Chinese.

## What you need

| Requirement | Why | Cost |
| --- | --- | --- |
| **Node.js 18.17 or newer** (tested with Node 24) and npm | runs the Next.js app | free |
| **An OpenAI API key** with access to `gpt-5.4-mini`, `gpt-5.4-nano`, `gpt-audio-1.5`, `gpt-4o-mini-tts`, `text-embedding-3-small` and `omni-moderation-latest` | all AI features | pay-as-you-go; a full demo run costs a few cents |
| **A Supabase project** | sign-in, database, photo storage | free tier is enough |
| **A Google Cloud OAuth client** | the only sign-in method is a Google account | free |
| A phone (optional) | the camera works best on a phone; on a computer you can pick photo files | — |

There are no API keys, passwords or tokens in this ZIP. All of them go into `.env.local`, which you create from `.env.example`.

## Installation, step by step

All commands run in this folder (the one with `package.json`).

### 1. Install the dependencies

```bash
node --version      # must be 18.17 or newer
npm ci              # installs the exact versions from package-lock.json
```

### 2. Create the Supabase project and database

1. Create a project at <https://supabase.com/dashboard>.
2. Open **SQL Editor → New query**, paste the whole content of [`supabase/schema.sql`](supabase/schema.sql) and click **Run**. It creates the tables (`profiles`, `encounters`, `cards`, `usage`, `activity`, `notebook`, `memories`), the row level security policies, two counter functions and the private `photos` storage bucket. It is safe to run again.
3. Open **Project Settings → API Keys** and note the **publishable key** (`sb_publishable_…`) and the **secret key** (`sb_secret_…`), and under **Data API** the **project URL** (`https://<project-ref>.supabase.co`).

### 3. Set up Google sign-in

1. In the Google Cloud Console (<https://console.cloud.google.com/apis/credentials>), create an **OAuth client ID** of type **Web application**. As **Authorized redirect URI** enter Supabase's callback: `https://<project-ref>.supabase.co/auth/v1/callback`. (Google may ask you to configure the OAuth consent screen first; *External*, testing mode, with your own account as a test user is enough.)
2. In Supabase, open **Authentication → Sign In / Providers → Google**, enable it and paste the client ID and client secret.
3. In Supabase, open **Authentication → URL Configuration**: set **Site URL** to `http://localhost:3000` and add `http://localhost:3000/**` to **Redirect URLs**. (When testing from a phone on your network, also add `http://<computer-ip>:3000/**`; for a deployment, its URL.)

### 4. Configure the environment variables

```bash
cp .env.example .env.local
```

Edit `.env.local`:

```env
OPENAI_API_KEY=sk-...                                   # server only
NEXT_PUBLIC_SUPABASE_URL=https://<project-ref>.supabase.co
NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=sb_publishable_...  # safe in the browser (row level security)
SUPABASE_SECRET_KEY=sb_secret_...                       # server only, used only to delete an account
```

Optional variables (described in `.env.example`): `DAILY_REQUEST_LIMIT` (AI requests per user and day, default 100), `AI_MODEL_<TASK>` to try another model for one kind of call (e.g. `AI_MODEL_TRANSLATE=gpt-4.1-mini`), and `AI_REASONING_EFFORT`.

### 5. Run the app

```bash
npm run dev
```

Open <http://localhost:3000> and sign in with Google. A new account starts with a short welcome (choose your native language) and then opens on Translate.

For a production build instead: `npm run build && npm start`.

**On a phone** (recommended, for the camera and voice): connect the phone and the computer to the same network, run `npm run dev -- --hostname 0.0.0.0` and open `http://<computer-ip>:3000` on the phone. Browsers allow the camera and microphone only on `https://` or `localhost`; on a plain `http://` address, use the gallery button to pick photos instead, or deploy the app (below).

### Deployment (optional)

The app runs on Vercel without changes: import the repository with **Root Directory** set to this folder, add the same environment variables, and add the Vercel URL to Supabase's Site URL / Redirect URLs.

## Try it: sample scenario

The folder [`samples/`](samples/) contains four photos of a real breakfast-shop menu in Taipei (the same one as in the demo video).

1. **Profile** (person icon, top right): native *English*, learning *Chinese (Traditional)*, destination *Taiwan*, level *Beginner*. Under *Personal*, write the note `lactose intolerant`.
2. **Translate:** tap the gallery button and pick the four photos from `samples/`. In the top bar choose the prompt mode **Help me order**, then tap **Translate**.
3. **Expected:** the four photos are read at once; each gets its own page with the menu sections and every price as written. Tap a line to see the original and hear it; tap **💡** for tips: they should warn about cheese (起司) and milk tea (奶茶), suggest soy milk (豆漿) and give the phrase 我要這個 ("I want this one").
4. **Follow-up:** ask `What is pork floss?` below the result.
5. **Save** the result with ☆ and find it in **Saved**.
6. **Conversate:** switch to the chat icon, say or type `Do you have a restroom here?`; then, on the local person's side, type `這裡沒有，不好意思`.
7. **Learn:** within a minute a lesson such as *Ordering breakfast* appears in the deck (a toast announces it). Open it, play the warm-up and the simulation.
8. **Profile → What the app knows about you:** after the lesson, the notebook shows what went well and what to practise next; delete or edit anything.

More scenarios, including a challenging one (a safety alert with a harmful custom instruction and a prompt injection), are described with their results in section 4 of the report.

## Project structure

```text
app/
  page.tsx                 the client app: the four screens, state, sync, agent triggers
  components/              screens and parts (TranslateResult, Conversate, Learn, AgentMemory, ProfileScreen…)
  contract.ts              every request and response type, the JSON schemas the models must follow, parsers
  client.ts                browser → API calls, NDJSON stream reading
  sync.ts                  local copy + outbox synced to Supabase
  i18n/                    UI texts in English, Czech and Traditional Chinese
  api/
    openai.ts              the one wrapper for every OpenAI call: model per task, timeouts, errors, logging
    moderation.ts          content check of user-written text
    companion/             POST /api/companion: translate, follow-up, lessons, games, simulation, tutor… (prompts.ts)
    agent/                 POST /api/agent: the memory/planning agent (tools, notebook, memories, retrieval)
    account/               DELETE /api/account
  auth/callback/           Google sign-in callback
  privacy/                 what is stored
supabase/schema.sql        database, row level security, storage bucket
samples/                   example photos for the sample scenario
API_CALLS.md               every AI call: input, output schema, model
```

## Known restrictions

- **Accounts and services:** the app needs your own OpenAI key, Supabase project and Google OAuth client (steps 2–4); there is no offline or mock mode.
- **Camera and microphone** need `https://` or `localhost`; dictation uses the browser's Web Speech API, which works best in Chrome / Edge on Android and desktop.
- **Reading photos:** small print can be misread, and rarely a whole column is skipped (see the report, section 4). Every translated line shows its original so the user can check it.
- **Pinyin** is written by the model and is occasionally wrong.
- **The agent** runs in the background after lessons, translations and the first app open of a day; its planning is plausible but not always consistent, which is why its notebook is visible and editable.
- **Limits:** 100 AI requests and 20 agent runs per user and day (configurable).
- **Languages:** the AI works with any language pair; the lesson features were tested mainly with Traditional Chinese, and the interface itself exists in English, Czech and Traditional Chinese.
