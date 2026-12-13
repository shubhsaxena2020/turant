# Turant dashboard

Open `/dashboard` from the account chip, the menu, or Account home. A guest can open cases saved in the same browser. Signing in from the dashboard returns to it.

## Account and device data

| Data | Where it lives | What the dashboard shows |
| --- | --- | --- |
| Profile and login | Account server, with a cached profile in this browser | Name, email used as the username, optional phone, password sign-in method and creation time. The profile editor returns to the dashboard after saving. |
| Recent sign-ins | The user's server row | The five most recent successful sign-ups or password sign-ins, newest first, with time and a coarse device label. Refreshing a cookie adds no entry. |
| Cases and evidence | This browser's existing report store and case IndexedDB | Drafts and confirmed cases, including a saved case without a report index entry. The list uses the current revision, sorts by creation date, searches banks and amounts, and opens the existing case flow. |
| Session history | This browser's `turant-sessions` IndexedDB, with local-storage and in-memory fallbacks | Talk, Call, Chat and Guided sessions have a start time, observed duration, active language settings, submitted turns and fixed output labels. A missing end time is displayed as unknown. The session log contains no conversation text or audio. |

New reports and cases carry the account ID active at creation, locally. Every device case remains accessible from the list. Personal totals include that account's cases and any guest or older cases the person explicitly selects. Guests see totals for unassigned cases. Fictional samples are excluded.

## Reading the outcomes

- Reported loss uses the latest case facts or draft amount. A payment ledger contributes confirmed disputed debits. Each currency has its own total.
- Recovered money comes from posted recovery credits linked to disputed debits, capped at each debit's value. Blocking a card records a reporting step. The current case model has no monetary field for a bank hold or block, so those tiles show **Not recorded yet**.
- Step counts use the case's reporting plan, including separate bank contacts. Skipped steps are listed separately. The follow-up count covers cases with a pending acknowledgement, a follow-up action, or a correction to facts previously reported. The app does not assign a deadline.
- Account JSON export contains the profile and recent sign-ins. Account deletion requires typing `DELETE`. Clearing device records requires typing `CLEAR` and removes all users' local cases, evidence, logs and preferences in this browser. A connected account is signed out. Offline erasure is available, with sign-out available after reconnecting.

## Release requirement

Apply `prototype/db/migrations/002_recent_signins.sql` before enabling this build against PostgreSQL. It adds one bounded-history JSONB field to existing users with an empty initial value. This lane used the in-memory account adapter and did not apply a migration to any database. The dashboard uses the existing account endpoints and adds **zero serverless functions**.

Historical sessions and device labels from before this change cannot be reconstructed. Browsers and devices have independent case histories.

## Verification

| Check | Result |
| --- | --- |
| TypeScript | `npx tsc --noEmit -p .` passed. |
| Prototype tests | All 556 tests in 49 files passed. The final full run used one worker. Seven dashboard tests cover case ordering, filtering, totals and outcomes. Three session-log tests cover lifecycle, isolation and clearing. The account suite covers 401 responses, per-user exports and bounded sign-in history. |
| Application build | `npx vite build` passed with Vite's bundle-size advisory. |
| Chromium journey | Verified signup, profile editing, a typed case and confirmed step, all four session modes, correct amounts and step counts, filtering, reopening cases, JSON download, both sign-out controls, account deletion and offline device erasure. Verified the guest prompt and retained device cases after sign-out. |

The sign-in rate-limit check exceeded its original five-second allowance on the shared CPU and passed when run alone. The three account tests that perform batches of real password hashes now allow 30 seconds. Their security assertions are unchanged.

The browser fixture produced ₹7,000 reported lost, ₹300 recovered, five reporting steps done, six left and one case needing follow-up. Confirming a card block left the blocked amount unrecorded. Including a ₹50 guest case changed the personal loss total to ₹7,050. Clearing that checkbox restored ₹7,000.

The reproducible browser journey is [dashboard.mjs](dashboard.mjs). After building the prototype, run `node harness/dashboard.mjs` from the repository root. Its local development server serves the Vite build and real account handler on loopback port 5440 with an ephemeral signing key and a fresh in-memory store. It uses one Chromium browser and actual browser storage. Assistant replies and speech recognition are controlled fixtures. The screenshots contain test data.

- [393 × 786 overview](dash-shots/dashboard-393x786.png) · [Cases](dash-shots/dashboard-cases-393x786.png) · [Sessions](dash-shots/dashboard-sessions-393x786.png)
- [360 × 640 overview](dash-shots/dashboard-360x640.png)
- [1280 × 800 overview](dash-shots/dashboard-1280x800.png)
