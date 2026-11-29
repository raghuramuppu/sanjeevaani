# Voice Omni

A voice-first hospital companion for elderly, low-literacy patients in India.
The patient never types. They speak in **Hindi** (default), **Telugu** or **English**, and the app speaks back.

Built for Wispr Flow x Scaler "India Runs on Voice", Round 2 (Healthcare).

> **Not a diagnosis tool.** The app collects symptoms and shows the way. A doctor always decides. Red flags always escalate to 108.

- **Live:** https://voice-omni.vercel.app (patient) · https://voice-omni.vercel.app/doctor (doctor). No login. Use Chrome or Edge and allow the microphone. The live site runs in demo mode (scripted replies, browser voice), shown by the yellow badge.
- **Demo video:** _TBD_

## Run it

```bash
docker compose up --build
```

- Patient screen: http://localhost:3000
- Doctor screen: http://localhost:3000/doctor (open it in a second tab or device)

No `.env` and no API keys are needed. See [Demo mode](#demo-mode).

## The flow

1. **Language:** tap one of three big buttons, or press the mic and say "हिंदी", "తెలుగు" or "English". Hindi is pre-selected.
2. **Symptoms by voice:** the patient describes the problem. The app asks up to 3 follow-up questions aloud (how long, how bad, fever or chest pain). Each answer is shown back so the patient can say it again.
3. **Red-flag check:** rules in `data/red-flags.json` plus the AI's own flag. A red flag turns the whole screen red, speaks "Call 108 now" and shows a one-tap `tel:108` button.
4. **Insurance by voice:** Ayushman (PM-JAY) card, ESIC card, or none. Big buttons are there as a backup.
5. **Routing card, spoken back:** hospital, department, room, floor, documents to carry and expected cost.
6. **Doctor screen (English):** triage summary and the original transcript. The doctor dictates the prescription by voice, reviews the patient-facing text, and sends it.
7. **Medicine explainer:** each medicine is described by how it looks and when to take it, in the patient's language ("छोटी पीली गोली, नाश्ते से पहले, 14 दिन"), with a reminder schedule. The drug name appears only as small secondary text.

## Demo mode

Each feature falls back on its own when its key is missing, and the app never crashes.
A small yellow **"key not set — demo mode"** badge shows which feature is in demo mode.

| Feature | With key | Without key (demo mode) |
|---|---|---|
| Speech-to-text | Sarvam AI `saaras:v4` | Browser `SpeechRecognition` (Chrome/Edge). If the browser has none, a scripted Hindi answer fills in when you press the mic. |
| Text-to-speech | Sarvam AI `bulbul:v3` | Browser `speechSynthesis`. Text always stays on screen. |
| Reasoning | Claude (`CLAUDE_MODEL`) with structured JSON output | Scripted replies from `data/demo-script.json` that walk the full flow (persona: Savitri Devi, 64, burning in the chest and stomach). On the first screen, the **"डेमो: इमरजेंसी"** chip switches to the red-flag path. |

The same fallback happens at runtime. If Sarvam returns an error (for example, no credits), voice switches to the browser and the badge says so. If Claude fails or the per-IP limit is reached, the scripted replies take over.

Red-flag rules always run, with or without keys.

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
| `UPSTASH_REDIS_REST_URL`, `UPSTASH_REDIS_REST_TOKEN` | Optional shared visit store. Leave empty for Docker (in-memory). Needed on serverless hosts like Vercel, where requests can land on different instances. Vercel's Upstash integration sets `KV_REST_API_URL`/`KV_REST_API_TOKEN`, which also work. |

Keys are read only in `app/api/*` server routes and are never sent to the browser. Never commit `.env`; it is in `.gitignore`.

## Rate limits

These are per IP, in memory:
- Claude: 30 calls per hour. When over the limit, the app uses demo replies.
- Sarvam: 200 calls per hour. When over the limit, the app uses browser voice.

## Develop

```bash
npm install
npm run dev     # http://localhost:3000
npm test        # red-flag rules, insurance parsing, rate limit, duration parsing
```

Microphone access needs `localhost` or HTTPS.

## Layout

```
app/page.tsx              patient screen
app/doctor/page.tsx       doctor screen
app/api/stt/route.ts      speech-to-text (Sarvam)
app/api/tts/route.ts      text-to-speech (Sarvam)
app/api/agent/route.ts    intake, insurance, routing, prescription
app/api/visit/route.ts    visit store (in memory, shared by both screens)
app/api/health/route.ts   which providers are active
lib/providers/            sarvam.ts, claude.ts, demo.ts
lib/redflags.ts           rule engine (negation-aware, Hindi/Hinglish/Telugu/English)
data/                     hospitals, schemes, red-flag rules, demo script
```

## Limits and honest notes

- Hospitals, rooms and OPD fees in `data/` are **demo data** for fictional hospitals.
- Visits are kept in memory in Docker (restarting the container clears them), or in Upstash Redis with a 24-hour expiry when its variables are set.
- Medicine appearance comes from the doctor's dictation. The AI is told never to invent a colour or shape, and the doctor reviews the text before it reaches the patient.
- The red-flag rules are keyword-based with simple negation handling ("सीने में दर्द नहीं है" does not fire; "साँस नहीं आ रही" does). They escalate only. They never clear a flag the AI raised.
