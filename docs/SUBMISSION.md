# GenHacks submission notes

## Official event facts

Verified from the Devpost event and rules pages on 2026-11-26:

- Event: **GenHacks**, Online.
- Submission window: **November 1, 2026, 5:00 PM ET** to **December 26, 2026, 5:00 PM ET**.
- Eligibility: students aged **13+**, any country except Devpost standard exceptions; solo or any team size.
- Tracks: Healthcare & Environmental; Robotics & IoT; AI/Agentic/Cybersecurity/Dev Tools; Open.
- Required: project page, demo video up to 3 minutes on YouTube/Vimeo with embedding enabled, public code link, chosen track and all team members on Devpost.
- Healthcare & Environmental track prize: **CAD 50** plus CAD 1,000 Adaption Lab credits.
- Overall prizes: CAD 500 / 200 / 150 plus sponsor credits.

Sources:

- <https://genhacks-open.devpost.com/>
- <https://genhacks-open.devpost.com/rules>

## Project

**MaternalScreen — offline antenatal screening and referral handover.**

### One-line pitch

A device-only maternal screening workflow that explains every red flag, creates a portable referral, and keeps the handover queue available without a network.

### How it was built

- Vanilla ES modules and accessible HTML/CSS; zero runtime dependencies.
- Deterministic rule engine with explicit reason codes and severity precedence.
- Versioned `localStorage` schema for visits and referrals.
- Service-worker app shell for offline reload.
- JSON referral serializer with schema validation.
- Node built-in test runner and a zero-dependency copy build.

### Tools and AI usage

The project was implemented with AI-assisted coding during the submission window. All rule behavior is encoded in readable source and covered by tests. No third-party AI service is called by the application.

### Judging narrative

1. **Real workflow:** intake → risk explanation → referral → handover → longitudinal history.
2. **Safety-oriented interaction:** missing critical data never produces a green result.
3. **Offline resilience:** the full app and saved records survive a reload with the server stopped.
4. **Visual clarity:** a calm clinical interface makes urgency and next action obvious.
5. **Reproducibility:** 19 tests, a production build and no hidden API keys.

## Evidence

- `npm test`: **23/23 pass**.
- `npm run build`: **success**.
- `docs/screenshot-red.png`: severe-BP scenario with `RED · IMMEDIATE`, score 185 and two reasons.
- `docs/screenshot-visits.png`: persisted visit and BP trend after reload.
- Offline browser check: service worker controller active; application and one saved visit restored after local server shutdown.

## Remaining user-approved gates

- Create the public code repository and paste its URL into Devpost.
- Upload the ≤3-minute demo video with embedding enabled.
- Add the user's name and any team members to the Devpost project.
- Register, submit publicly and complete any account verification in the user's own session.
