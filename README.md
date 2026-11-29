# MaternalScreen

Offline-first antenatal screening with explainable red flags, structured referral generation and a local handover queue. Built for the **GenHacks Healthcare & Environmental track**.

## What it does

MaternalScreen turns a short maternal intake into a red/yellow/green screen, lists the exact observations behind the decision, and creates a versioned referral JSON. Visits remain on the device, so a health worker can compare blood pressure across contacts and track pending handovers without connectivity.

- **Deterministic safety rules:** severe-range BP, seizure, heavy bleeding, neurologic symptoms, RUQ pain and reduced fetal movement at ≥28 weeks are red.
- **No false green:** missing BP, gestational age or fetal movement when required produces a same-day review instead of reassurance.
- **Longitudinal record:** visit history and BP deltas are calculated locally.
- **Handover queue:** pending referrals remain visible until marked handed-over.
- **Offline app shell:** a service worker caches the interface and all modules after the first load.
- **Portable output:** copy, download or print a structured referral.

## Run

```bash
npm test
npm run build
npm run dev
```

Open <http://127.0.0.1:4174>. No package installation is required.

For production, serve `dist/` over HTTPS or localhost. The first visit online caches the application; subsequent visits work offline.

## Demo

1. Click **Severe BP**. The result is `RED · IMMEDIATE` with reasons `SEVERE_BP` and `NEUROLOGIC`.
2. Open **Structured referral** and copy or download the JSON.
3. Open **Referral queue** and mark the referral handed over.
4. Open **Visit history** to see the saved BP and rule weight.
5. Reload with the local server stopped. The cached app and saved visit still load.

## Project structure

```text
public/index.html          application shell
public/app.js              workflow and rendering
public/src/engine.js       deterministic rules and referral schema
public/src/storage.js      local persistence and handover state
public/sw.js               offline cache
scripts/build.mjs          zero-dependency production build
scripts/serve.mjs          local static server
test/engine.test.mjs       19 rule and schema checks
test/product.test.mjs      4 persistence and product-workflow checks
docs/                      submission, demo and implementation evidence
```

## Verification

- **23/23 tests pass.**
- Production build succeeds with no runtime dependencies.
- Browser check: severe-BP scenario produces `Emergency now`, two explicit red reasons and one persisted visit.
- Offline check: with the local server stopped, a reload restores the cached application and saved visit.
- No external fonts, scripts, trackers or model APIs are requested.

## GenHacks requirements

| Requirement | Delivered |
|---|---|
| New project built during the event | Implementation and development log dated 2026-11-26/27 |
| Healthcare & Environmental track | Maternal screening and referral workflow |
| Project page | README plus `docs/SUBMISSION.md` |
| Demo video ≤3 minutes | `docs/DEMO-SCRIPT.md` and browser evidence |
| Public code link | Local source package ready for the user's approved repository |
| Tools and AI usage | Documented in `docs/SUBMISSION.md` |

See [`docs/SUBMISSION.md`](docs/SUBMISSION.md) for official dates, eligibility and submission gates.

## License

MIT. See `LICENSE`.
