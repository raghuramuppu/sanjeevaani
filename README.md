# Voice Omni

Voice-first hospital companion for elderly, low-literacy patients in India.
Hackathon: Wispr Flow x Scaler "Build for Bharat", Round 2 (Healthcare access).

> Not a diagnosis tool. A doctor always decides. Red flags always escalate to 108.

## Run

```bash
docker compose up --build
```

Open http://localhost:3000 (patient) and http://localhost:3000/doctor (doctor).

No `.env` or API keys are needed. Without keys, features fall back to **demo mode**
and show a "key not set — demo mode" badge.

## Configure (optional)

```bash
cp .env.example .env   # then fill in keys
```

| Variable | Purpose |
|---|---|
| `SARVAM_API_KEY` | Speech-to-text and text-to-speech (Sarvam AI) |
| `ANTHROPIC_API_KEY` | Reasoning (Claude) |
| `CLAUDE_MODEL` | Claude model id (default `claude-sonnet-5-5`) |
| `DEMO_MODE` | `auto` \| `on` \| `off` |

## Links

- Live: _TBD_
- Demo video: _TBD_

## Status

Phase 0 (scaffold) done. See CLAUDE.md for the phase plan.
