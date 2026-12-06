# Sedero: notes for Claude Code

Sedero is a phone app for erosion and sediment control (ESC) inspectors: photos on site, tap what's wrong, get a finished Word or PDF report plus an Excel log. The owner, Abe, is a civil engineer, not a developer. Explain every change in plain language.

The full plan lives in the doc "Sedero — Workstream Briefs (Chats + Claude Code)": https://claude.ai/artifact/Fjkree5FGkTvWVYRtZot7U. Abe will say which task number a session is for. Do one task per session.

## Where things are

- `src/app.js` app logic, `src/report.js` Word/PDF/Excel output, `src/cloud.js` accounts and sync, `src/shell.html` screens, `src/site/` product website.
- Build: `python3 src/build.py` makes one self-contained file in `src/dist/v2/`; copy it to `v2/`. Copy `src/site/` to `site/`.
- Store apps: Capacitor projects in `native/`, cloud builds in `codemagic.yaml` (tags `ios-*`, `android-*`). Capacitor needs Node 22.12+.
- Cloud: `cloud/schema.sql` and `cloud/tests/`. Cloud stays off until `src/cloud-config.json` has the Supabase URL and publishable key.
- `rename.py` renames the app; `SETUP.md` lists account steps; `store/` has listing text and screenshots.
- Brand: clay `#A88D63`, sky blue `#5A9FCB`, sand `#EFE6D6`, Quicksand for wordmark and headings ("Sed" clay, "ero" sky).

## Tasks (details in the doc)

1. Recolour the app from lime to clay and sky blue (theme, icon, splash, store screenshots, website phone screenshot).
2. Camera card import on laptop (only if Abe confirms cameras are common).
3. Demo-ready sample data (made-up sites only).
4. Connect the real Supabase project and test two-phone sync.
5. Point sedero.ca at the website.
6. App Store and Google Play builds via Codemagic (TestFlight, Play closed testing).
7. Match a pilot firm's report template.
8. CSA W202 gap fixes from Abe's gap list.
9. Later: French reports, payments, voice notes, drawing markup.

Before task 1, add a basic automated test that builds a sample report, so later changes can be checked.

## Rules

- Build and check the app in a browser before pushing; look at screenshots of anything visual.
- Pushing to `main` publishes the live site. Pull first; others may have edited the repo.
- Leave the `/serena/` page alone.
- Never commit passwords, private keys, signing keys or the Supabase service key. The publishable key is fine.
- Never use Abe's employer's name, sites, clients, photos or reports.
- Never copy CSA standard text, and never claim CISEC, IECA, CSA or any city approves Sedero.
