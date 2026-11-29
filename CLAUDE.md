# SanjeeVaani (formerly Voice Omni) — build guide for Claude Code

> Update 2026-11-29: the flow changed after Phase 5. A family member (Ramesh) sets the app up once on /setup; the patient's insurance comes pre-filled from her (demo) health record, so the app no longer asks her about insurance; the family gets in-app alerts on /family; the doctor screen shows a patient only after intake is finished. The standing instruction is to proceed with the approved plan without asking for approvals.

Hackathon: Wispr Flow x Scaler "Build for Bharat", Round 2. Theme: Healthcare access.
Deadline: submit by 30 Nov 2026, 11:59 PM IST (target 8 PM). Solo builder.

## What we are building
A voice-first hospital companion for elderly, low-literacy patients in India.
The patient NEVER types. Every patient input is by voice.
Languages: Hindi (hi-IN) is the DEFAULT and the demo language (simple everyday Hindi; accept Hinglish code-mixing). Also support Telugu (te-IN) and English (en-IN) via the language picker.
All patient-facing text and speech is in the chosen language (Devanagari for Hindi). Doctor screen is English.
One core flow, end to end. Not a full product. Do not add features outside the flow below.

### The core flow
1. Language pick (voice or one big tap). Hindi pre-selected.
2. Spoken symptom intake. AI asks at most 3 follow-up questions aloud (duration, severity, fever/chest pain etc.). Patient answers by voice.
3. Red-flag check (rules in data/red-flags.json + AI flag). If red flag: full red screen, speak "Call 108 now", one-tap `tel:108` button.
4. Insurance by voice: "Ayushman (PM-JAY) card, ESIC card, or none?"
5. Routing card, spoken back: hospital, department, OPD room, floor, documents to carry, expected cost ("Free under PM-JAY").
6. Doctor screen (/doctor, English): triage summary + original transcript. Doctor dictates prescription by voice.
7. Patient medicine explainer: each medicine described by look and timing in the patient's language ("छोटी सफ़ेद गोली, नाश्ते और रात के खाने के बाद, 5 दिन" = small white tablet, after breakfast and dinner, 5 days), plus a reminder schedule. NO drug-name-only output for the patient.

Safety: never present output as a diagnosis. Always say a doctor decides. Red flags always escalate.

## Hard rules from the hackathon (pass/fail)
- `docker compose up` must start the app and show the main screen with NO .env and NO keys.
- Missing key => that feature falls back to demo mode and shows a small "key not set — demo mode" badge. Never crash.
- `.env.example` lists every variable with placeholder values. Never commit real keys. `.env` is in .gitignore.
- Public GitHub repo. README with run steps, demo-mode note, live link, video link.

## Stack
- Next.js 15 (App Router) + TypeScript + Tailwind. One container. `output: "standalone"`.
- Speech-to-text: Sarvam AI (Saarika) via server route. Fallback: browser Web Speech API (SpeechRecognition, lang hi-IN default, te-IN, en-IN).
- data/demo-script.json: the scripted demo-mode conversation is in Hindi (Savitri Devi, 64, chest/stomach complaint path plus a red-flag path).
- Text-to-speech: Sarvam AI (Bulbul) via server route. Fallback: browser speechSynthesis.
- Reasoning: Anthropic Claude API, model from env CLAUDE_MODEL (default `claude-sonnet-5-5`), JSON output. Fallback: scripted replies in data/demo-script.json that walk the full flow.
- Data: JSON seed files only, no database. Visit state in an in-memory store keyed by visit id (patient and doctor screens share it).
- Keys are read ONLY in app/api/* server routes. Never sent to the browser.
- Before writing Sarvam or Claude calls, check the current official API docs for endpoints, field names and model ids; do not guess.

## Env vars
```
SARVAM_API_KEY=your-sarvam-key
ANTHROPIC_API_KEY=your-anthropic-key
CLAUDE_MODEL=claude-sonnet-5-5
DEMO_MODE=auto   # auto | on | off
```

## Layout
```
app/page.tsx              patient screen
app/doctor/page.tsx       doctor screen
app/api/stt/route.ts      speech-to-text
app/api/tts/route.ts      text-to-speech
app/api/agent/route.ts    intake / routing / prescription AI
app/api/visit/route.ts    visit store (GET/POST)
app/api/health/route.ts   reports which keys are set
lib/providers/{sarvam,claude,demo}.ts   one interface each
data/hospitals.json  data/schemes.json  data/red-flags.json  data/demo-script.json
Dockerfile  docker-compose.yml  .env.example  README.md
```

## Triage JSON (agent output)
```json
{
  "next_question": "string in patient language, or null when done",
  "chief_complaint_en": "string",
  "symptoms": ["string"],
  "duration": "string",
  "severity": "mild|moderate|severe",
  "red_flags": ["string"],
  "emergency": false,
  "department": "General Medicine|Cardiology|Orthopaedics|Gynaecology|Paediatrics|ENT|Dermatology|Ophthalmology",
  "patient_message": "short spoken reply in patient language"
}
```

## Prescription JSON
```json
{
  "medicines": [
    {"name": "string", "form": "tablet|capsule|syrup|drops|injection|ointment",
     "looks_like": "small white round tablet", "dose": "1", "times": ["after breakfast","after dinner"],
     "days": 5, "patient_explanation": "in patient language"}
  ],
  "advice_patient_language": "string",
  "follow_up_days": 7
}
```

## UI rules (users are 60+)
- One huge mic button, push-to-talk and tap-to-toggle. Visible listening state.
- Font 22px+, high contrast, very few words on screen. Every on-screen instruction is also spoken.
- Show the transcript so the patient can say "no, again". Loading state while AI thinks.
- Works on phone width.

## docker-compose.yml must
- have one service `web`, ports "3000:3000"
- use `env_file: [{ path: .env, required: false }]` so it starts without .env

## Phases (do one at a time, test, commit)
- Phase 0: scaffold, Dockerfile, compose, .env.example, README skeleton, /api/health. Verify `docker compose up --build` with no .env.
- Phase 1: voice loop (STT + TTS + fallbacks + demo badge).
- Phase 2: intake agent, follow-ups, red-flag screen. Unit tests for red-flag rules.
- Phase 3: insurance question, routing card, doctor screen.
- Phase 4: prescription dictation + medicine explainer + reminder list.
- Phase 5: polish, rate limit API routes (~30 AI calls/hour per IP), README final.

After each phase: run the app, walk the flow, then commit with a clear message.
