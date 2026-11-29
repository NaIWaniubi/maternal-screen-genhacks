# MaternalScreen implementation plan

## Goal

Deliver a new, offline-first antenatal screening and referral workflow for the GenHacks Healthcare & Environmental track. The application must work after first load without a network, explain every red/yellow/green decision, persist visits locally, and produce a structured referral summary.

## Compatibility matrix

| Surface | Requirement | Implementation |
|---|---|---|
| Browser | Chrome/Edge/Firefox current | ES modules, Web Crypto, localStorage, service worker |
| Offline | Full screening after first load | Service-worker app shell; no runtime CDN or font requests |
| Input | Mouse, keyboard, touch, optional speech | Accessible form controls; typed path always available |
| Data | Local-only by default | Versioned localStorage records; no patient data leaves device |
| Export | Clipboard, JSON download, print | Referral serializer and print stylesheet |
| Build | Zero runtime dependencies | Node copy/build script; Node test runner |

## Slices

1. **Rules core:** deterministic antenatal red flags, escalation, missing-data handling and referral generation.
2. **Persistence:** versioned visits, pending-referral queue and longitudinal trend calculations.
3. **Workflow UI:** intake, result explanation, referral, visits and queue panels.
4. **Offline shell:** service worker, manifest and production build.
5. **Evidence:** automated tests, screenshots, demo script and submission narrative.

## Acceptance assertions

- Severe range BP (`>=160` systolic or `>=110` diastolic) is always red.
- Reduced fetal movement at or beyond 28 weeks is always red.
- A red result is never downgraded by missing optional fields.
- Every result contains at least one explicit reason code and a route.
- A completed visit is persisted and appears in the visits list after reload.
- Referral JSON validates and round-trips without losing answers or rule outcomes.
- Pending referrals remain visible offline and can be marked handed-over.
- `npm test` and `npm run build` pass.
- Production output has no external HTTP dependencies.
