# Turant admin console

Team-only operations console at `/admin` (data from `GET /api/admin`, which reads the accounts database and the brain's `GET /v1/admin`).

## What it shows
- **Overview**: accounts, new today, active sessions, chat turns, calls, agent actions, errors; 7-day sign-up chart; agent actions by kind; health cards for Brain, Speech to text, AI model, Database (status and latency). Refreshes every 10 s, paused while the tab is hidden.
- **Agents**: last ~30 agent and comms events (email outbox, IVR calls, portal rehearsal) with status pills.
- **Accounts**: newest 10 accounts, emails masked (`a***@g***.com`), name initial only; sign-ins in 24 h; rate-limit hits in 1 h.
- **System**: uptime, model, per-route request count, average and p95 latency, 5xx errors.

Brain figures are in-memory counters since the brain last started. If the brain is unreachable (4 s timeout) the console still shows account numbers and marks the brain Down.

## Environment
- `ADMIN_EMAILS` (Vercel): comma-separated, case-insensitive list of team emails. Empty or unset means nobody is allowed.
- Existing, already needed: `JWT_SECRET`, `DATABASE_URL`, `TURANT_BRAIN_URL`, `TURANT_BRAIN_SECRET`.
- Brain needs no new variable; restart it to load `GET /v1/admin`.

## How it is gated
`/api/admin` requires `Authorization: Bearer <access token>` (same JWT as `/api/profile`). No token or a bad token returns 401; a valid token whose email is not in `ADMIN_EMAILS` returns 403 with no data. The `/admin` page shows "This console is for the Turant team" on 403 and sends signed-out visitors to `/signin?from=admin`. The "Admin console" link in the account menu appears only after `/api/admin` returned 200.

## Privacy
No phone numbers, email addresses, message text or full UTRs leave the brain: events use fixed wording and a bank name only. Account emails are masked on the server. Cases are not synced; they stay on the phone.

## Limits
- "Sign-ins 24 h" counts each user's last 5 recorded sign-ins (needs migration 002), so it undercounts heavy users.
- Counters reset on brain restart; the event feed holds the last 30.
- Dev: `/api/admin` is not wired into the local vite dev plugin; use `harness/admin-shots/shoot.py` (mocked data) to view the UI.

## v2: admin-only dashboard and full monitoring (13 Dec)
- `/dashboard` is no longer a user page. Admins are sent to `/admin`; everyone else sees "Admins only". The account pill opens `/profile`; the menu has no Dashboard entry.
- `GET /api/admin` now also returns `console` (admin-only, unmasked, capped at 200 rows): `users` (name, email, phone, city, state, bank, created, last sign-in, recent sign-in count, active sessions), `signins` (newest first), and notes. The role check runs before any user data is read.
- New tabs: Users (search, detail drawer), Sign-ins, Cases, Outbox (brain events of kind email, comms and ivr_call).
- Sign-ins: only the last 5 successful sign-ins per account (`users.recent_signins`, migration 002). Without that column the tab says so. Sign-outs and failed sign-ins are not recorded anywhere.
- Cases: the server stores none (they stay on the phone), so the Cases tab says that instead of listing rows.
- Local dev: `server/dev.mjs` now serves `/api/admin` from the in-memory store; run vite with `ADMIN_EMAILS` and `JWT_SECRET` set.
