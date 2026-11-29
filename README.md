# SanjeeVaani

*Sanjeevani* is the life-giving herb; *vaani* is voice. **SanjeeVaani is a voice-first hospital companion for elderly, low-literacy patients in India.** The patient never types. She speaks in **Hindi** (default), **Telugu** or **English**, and the app speaks back. Her family sets the app up once and gets alerts when she is unwell.

Built for Wispr Flow x Scaler "India Runs on Voice", Round 2 (Healthcare).

> **Not a diagnosis tool.** The app collects symptoms and shows the way. A doctor always decides. Red flags always escalate to 108.

- **Live:** https://sanjeevaani.vercel.app (patient) · [/setup](https://sanjeevaani.vercel.app/setup) (family setup) · [/family](https://sanjeevaani.vercel.app/family) (family alerts) · [/doctor](https://sanjeevaani.vercel.app/doctor) (doctor). No login. Use Chrome or Edge and allow the microphone.
- **Demo video:** https://youtu.be/OkL9eGhVk1w

## Run it

```bash
docker compose up --build
```

Open http://localhost:3000. No `.env` and no API keys are needed. See [Demo mode](#demo-mode).

## Try the whole story in 2 minutes

1. Open **/setup**. Type the demo number `9876500001` and press "Find her health record": Savitri Devi, 64, Ayushman card active. Enter a family name and number, and finish. (This is what her son Ramesh does once.)
2. Open **/** (the patient app). Savitri's card shows with her insurance already on file. Tap हिंदी and answer by voice. With no voice available, press the mic and the demo answer fills in.
3. Open **/family** in another tab or phone with the family number: an alert arrives when she finishes describing her symptoms ("Savitri is not feeling well…"). Use the "डेमो: इमरजेंसी" chip on the patient screen to see the urgent red-flag alert.
4. Open **/doctor**: she appears only after intake is finished. Dictate (or use the example dictation), review, and press "Send to patient". Her medicine screen appears, and the family gets a medicines alert.

Without a profile (skip step 1), the app works as before and asks the insurance question by voice.

## The flow

0. **Family setup (once):** the son enters her mobile number. Her insurance details come from her health record (demo data here; production would use ABDM / NHA). He adds his own number for alerts.
1. **Language:** one big tap, or say "हिंदी", "తెలుగు" or "English". Her language is pre-selected, and the app greets her by name.
2. **Symptoms by voice:** the patient describes the problem. The app asks up to 3 follow-up questions aloud (how long, how bad, fever or chest pain). Each answer is shown back so she can say it again.
3. **Red-flag check:** rules in `data/red-flags.json` plus the AI's own flag. A red flag turns the whole screen red, speaks "Call 108 now" and shows a one-tap `tel:108` button. The family gets an urgent alert.
4. **Routing card, spoken back:** hospital, department, room, floor, documents to carry and expected cost. Her insurance is already known, so she is not asked about it. The family is told she is on her way.
5. **Doctor screen (English):** she shows up after intake is complete, with a triage summary and her original words. The doctor dictates the prescription by voice, reviews the patient-facing text, and sends it.
6. **Medicine explainer:** each medicine described by how it looks and when to take it, in her language, with a reminder schedule. The family gets a summary.

## Demo mode

Each feature falls back on its own when its key is missing, and the app never crashes.
A small yellow **"key not set — demo mode"** badge shows which feature is in demo mode.

| Feature | With key | Without key (demo mode) |
|---|---|---|
| Speech-to-text | Sarvam AI `saaras:v4` | Browser `SpeechRecognition` (Chrome/Edge). If the browser has none, a scripted Hindi answer fills in when you press the mic. |
| Text-to-speech | Sarvam AI `bulbul:v3` | Browser `speechSynthesis`. Text always stays on screen. |
| Reasoning | Claude (`CLAUDE_MODEL`) with structured JSON output | Scripted replies from `data/demo-script.json` that walk the full flow (persona: Savitri Devi, 64). The "डेमो: इमरजेंसी" chip switches to the red-flag path. |

The same fallback happens at runtime. If Sarvam returns an error (for example, no credits), voice switches to the browser and the badge says so. If Claude fails or the per-IP limit is reached, the scripted replies take over. Red-flag rules always run, with or without keys.

For screen recordings, opening any page with `?present=1` hides the badges. This is only a presentation switch; the default behaviour is unchanged.

## Configure (optional)

```bash
cp .env.example .env   # then fill in keys
docker compose up --build
```

| Variable | Purpose |
|---|---|
| `SARVAM_API_KEY` | Speech-to-text and text-to-speech ([Sarvam AI](https://docs.sarvam.ai)) |
| `ANTHROPIC_API_KEY` | Intake triage and prescription structuring (Claude) |
| `CLAUDE_MODEL` | Claude model id. Default: `claude-sonnet-5-5` |
| `DEMO_MODE` | `auto` (default): use keys when set. `on`: force demo mode even with keys. `off`: same as `auto`; a missing key still falls back so the app never crashes. |
| `UPSTASH_REDIS_REST_URL`, `UPSTASH_REDIS_REST_TOKEN` | Optional shared store for visits, family profiles and alerts. Leave empty for Docker (in-memory). Needed on serverless hosts like Vercel. Vercel's Upstash integration sets `KV_REST_API_URL`/`KV_REST_API_TOKEN`, which also work. |

Keys are read only in `app/api/*` server routes and are never sent to the browser. Never commit `.env`; it is in `.gitignore`.

## Rate limits

Per IP, in memory: Claude 30 calls per hour (then demo replies); Sarvam 200 calls per hour (then browser voice).

## Develop

```bash
npm install
npm run dev     # http://localhost:3000
npm test        # red-flag rules, insurance parsing, profiles/alerts/flow, rate limit
```

Microphone access needs `localhost` or HTTPS.

## Layout

```
app/page.tsx              patient screen
app/setup/page.tsx        family setup (one time)
app/family/page.tsx       family alerts
app/doctor/page.tsx       doctor screen
app/api/stt|tts           speech (Sarvam)
app/api/agent/route.ts    intake, insurance fallback, routing, prescription, family alerts
app/api/visit|profile     visits and family profiles (in memory, or Redis)
app/api/health/route.ts   which providers are active
lib/providers/            sarvam.ts, claude.ts, demo.ts
lib/redflags.ts           rule engine (negation-aware, Hindi/Hinglish/Telugu/English)
lib/flow.ts, alerts.ts    pure flow helpers and family alert builders (unit-tested)
data/                     hospitals, schemes, health records (demo), red-flag rules, demo script
```

## Limits and honest notes

- Hospitals, rooms, OPD fees and the **health records in `data/` are demo data** for fictional hospitals and people. A real health-record lookup needs ABDM / NHA integration.
- Family alerts are shown **in the app** (the /family screen). WhatsApp / SMS delivery is planned for Round 3.
- Visits are kept in memory in Docker (restarting the container clears them), or in Upstash Redis when its variables are set (visits 24 hours, family profiles 30 days).
- Medicine appearance comes from the doctor's dictation. The AI is told never to invent a colour or shape, and the doctor reviews the text before it reaches the patient.
- The red-flag rules are keyword-based with simple negation handling. They escalate only; they never clear a flag the AI raised.
- SanjeeVaani is unrelated to the government's eSanjeevani teleconsultation service.
