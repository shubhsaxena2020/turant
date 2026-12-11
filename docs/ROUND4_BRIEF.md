# Round 4 brief: Turant app journey, accounts, and the 3D redesign

Owner: Shubh. Builder: Codex gpt-6.2-astra. Coordinator and reviewer: Claude Code.
Branch `round4` in worktree `C:\Users\shubh\Projects\bfb-round4` (cut from `round3` at 83005bb).
`round3` is the frozen stage build and must not be touched.

## Goal

Today the intro site (https://turant-intro.vercel.app, repo `C:\Users\shubh\Projects\turant-intro`) has an "Open Turant" button that drops people straight into the voice recorder. Replace that with a real product journey:

intro site -> app welcome -> (hurry: report now, no sign-in) or (sign in / create account -> home dashboard -> report, cases, profile)

The whole app takes the intro site's look: palette, type, the original 3D robot head, the motion language. It has to feel like one product, not a landing page bolted onto a form.

## Non-negotiables

1. The hurry path never asks for an account. From the welcome screen, one tap starts a report. The path also works offline once the app has loaded, exactly as it does now.
2. Reports stay on the device. The account stores only the profile (below) and auth data. No case, transcript, amount, UTR or audio is ever sent to the ACCOUNT server or stored in the accounts database. Copy must say this plainly: "Your reports are saved only on this phone. Your account only keeps your profile."
   CLARIFICATION (added after the first build): this rule is about the new account system ONLY. It does NOT change any round3 voice or AI behaviour. Browser speech recognition (Web Speech, including the cloud service the browser uses), the Whisper fallback loaded from Hugging Face, the neural voice (`api/tts.ts`), the AI conversation (`askBrain`, `api/chat.ts`) and the voice call agent (`api/call.ts`) must all work exactly as they do in round3. The "no third-party runtime requests" rule in the Do-not list covers only the new fonts and the 3D head, not the existing speech and AI features.
3. Everything in round3 keeps working: the case store (versions, Web Lock, baseRev conflicts, stale-copy refusal, WhatsApp hand-off, pinned links), Whisper local speech (`speech=whisper`), the offline service worker, and every existing `data-testid`. All 306 existing tests must still pass. Never weaken a case-store guarantee in order to restyle a screen.
4. English UI only. No Hinglish. Speech languages stay as they are.
5. Sourced facts only (1930 helpline, cybercrime.gov.in). No invented numbers, testimonials or claims. The demo case stays labelled DEMO and fictional.
6. Original assets only. Reuse our own robot head GLB from `C:\Users\shubh\Projects\turant-intro\site\public\models\listener.glb` and our own fonts and tokens from that repo. Copy nothing from kvartobrenovac.rs or chaingpt.org.
7. Accessible: keyboard, visible focus, labels, AA contrast, `prefers-reduced-motion` (the 3D head goes still and the motion turns into simple fades), 44px tap targets, and it works at 360px width.
8. No secrets in git, logs or client bundles. `JWT_SECRET` and `DATABASE_URL` come only from the environment. Never print them.

## Pages and routes

Use real URLs with the History API (a small router is fine, no heavy framework), with a Vercel SPA rewrite so deep links load. Keep the existing pin and query parameters working (`?case=`, `?rev=`, `speech=whisper`, `mode=guided`).

| Route | Who | What |
|---|---|---|
| `/` | everyone | Welcome. The 3D head in the intro's hero pose (it continues the intro's last frame, so the hand-off feels like one camera move). Primary: "Report a fraud now" (no sign-in). Secondary: "Sign in" and "Create account". If signed in: "Continue as <name>" goes to `/home`. If a local case is open: "Continue your report" with its next action. Also shows the Call 1930 link. |
| `/report` | everyone | The existing flow: Talk -> Check -> Document -> Call -> Done, restyled. The head reacts to state: Listen while the mic is on (subtle pulse to the input level), Check on the check screen, Report on done. If a profile exists, prefill name, phone, city/state and bank in the complaint text, with each field editable and removable before copying. |
| `/signin` | guests | Email and password. "Forgot password" is out of scope: no email sending. Say "Contact support" is not available and instead offer "Create a new account". Do not fake a reset flow. |
| `/signup` | guests | Name, email, password (min 10 chars, strength hint), consent line about what is stored. On success go to `/profile?welcome=1` to finish the profile, with a skip button. |
| `/home` | signed in | Dashboard: greeting with the head, a large "Report a fraud" action, the open cases from the local case store with their next action (Call 1930 again / tell your bank / update the cybercrime complaint), profile completeness, quick links (Call 1930, cybercrime.gov.in, How Turant works -> intro site). |
| `/cases` | everyone | The existing history screen, restyled, as a page (cases are local, so guests have it too). `/cases/:id` opens one case (same as today's pinned view). |
| `/profile` | signed in | Edit name, phone (optional), state and city (optional), primary bank (optional), preferred speech language, voice replies on/off. Buttons: Save, Sign out, Sign out of all devices, Download my data (JSON), Delete account (type DELETE to confirm; deletes the server row and the local profile copy, keeps local cases unless the user also ticks "Delete my reports on this phone"). |
| `*` | everyone | 404 with the head looking around, plus links back. |

Navigation: a top bar in the intro's style (logo mark, Call 1930 pill, menu). The menu holds Home or Welcome, Report, My cases, Profile or Sign in, How it works (intro site), Sign out. The current page is marked.

## Auth design (JWT)

Vercel serverless functions under `prototype/api/` (Node runtime). Keep them small and dependency-light (`jose` for JWT, `node:crypto` scrypt for passwords, `postgres` or `@neondatabase/serverless` for the database).

- Passwords: scrypt with a per-user random salt and a timing-safe compare. Store algorithm parameters with the hash.
- Access token: JWT HS256 signed with `JWT_SECRET`, 15 minutes, claims `sub`, `iat`, `exp`, `iss=turant`, `aud=turant-app`, `ver` (the token version). The client keeps it in memory only, never in localStorage.
- Refresh token: a random 256-bit opaque token in an `HttpOnly; Secure; SameSite=Lax; Path=/api/auth` cookie, 30 days. Store only its SHA-256 hash in the database. Rotate it on every refresh. If an already-used refresh token comes back, revoke that user's whole token family.
- Endpoints: `POST /api/auth/signup`, `POST /api/auth/signin`, `POST /api/auth/refresh`, `POST /api/auth/signout`, `POST /api/auth/signout-all` (bumps the user's token version, which invalidates all access tokens), `GET/PUT /api/profile`, `GET /api/profile/export`, `DELETE /api/account`.
- CSRF: state-changing endpoints require the header `X-Turant-Client: 1` and a same-origin `Origin`. JSON bodies only.
- Rate limits stored in the DB: sign-in 5 failures per email per 15 minutes and 20 per IP per 15 minutes; signup 5 per IP per hour. Return a generic "Email or password is wrong" so emails can't be enumerated.
- Validation on the server for every field (length limits, email format, Indian phone format optional, allowed bank and language values).
- Schema migrations in `prototype/db/migrations/*.sql`: `users` (id uuid, email unique lowercased, name, password_hash, token_version, created_at), `profiles` (user_id FK cascade, phone, state, city, bank, speech_lang, voice_on, updated_at), `refresh_tokens` (id, user_id, family_id, token_hash, expires_at, used_at, revoked_at), `rate_limits`. Include a `db:migrate` script.
- Local dev and tests: a storage adapter interface with a Postgres implementation and an in-memory implementation, picked by whether `DATABASE_URL` is set. Unit-test the auth module (vitest) against the in-memory store, including expiry, rotation, reuse detection, signout-all, rate limits and delete account.
- Offline: if the app is offline, the hurry path and local cases still work. Signed-in pages show the cached profile read-only with "You're offline. Changes will save when you're back online." Never block reporting on auth.

## Visual system (take it from the intro site)

- Palette: ink #0E0C12, cream #FFFFEB, lilac #F0D7FF, violet #B48CFF, teal #034F46, ember #FF5A36. Fonts: Archivo (variable), EB Garamond Italic for accent words, JetBrains Mono for small labels. Read `turant-intro/site/src` for the exact tokens, type scale and components, and port them into the app's Tailwind theme.
- One persistent 3D canvas in the app shell holds the same head. It moves between poses on route changes (GSAP), like the intro's scroll choreography, but driven by navigation and app state instead of scroll. The head has variants (Speak, Listen, Check, Report) using the intro's changer effect.
- The head must never cover text or controls. Each page defines a safe zone for it, and on small phones it sits above the content, smaller.
- Load three.js and the GLB lazily after first paint. Show a static poster image of the head until it is ready, and keep the poster if WebGL fails. Mobile DPR cap 1.5, an fps watchdog that steps quality down, pause when the tab is hidden, cap at 30 fps while the mic is recording or Whisper is transcribing, so speech never stutters.
- Motion: page transitions (a mask or clip reveal like the intro's), staggered headline reveals using SplitText, a mic button that breathes with the input level, a check list where items tick in as they are filled, and a done screen with a short celebration of the head (no confetti spam). One orchestrated moment per screen. Reduced motion turns all of this into fades.
- Make it friendlier than today: bigger tap targets, one primary action per screen, plain words, progress shown as the four steps (Speak, Listen, Check, Report) that the intro already teaches.

## Intro site hand-off (done in a separate Codex run on the turant-intro repo; listed here so both sides match)

- "Open Turant" and the other app links go to the app's `/` welcome (configurable `APP_URL`).
- The intro's "No account." copy becomes "No account needed."
- The intro footer pose and the app welcome pose match.

## Verification you must do before finishing

- `npm run build` and `npm test` pass. Note any new tests.
- Playwright e2e (Chromium at 390x844 and 1440x900, plus WebKit iPhone emulation) covering: hurry report end to end with typed input; signup -> profile -> home -> report with profile prefill -> case shows on home; sign out and sign in again; refresh-token rotation (reload after the access token expires, using a short TTL in test); signout-all; delete account; offline hurry path (`context.setOffline(true)` after load); deep link `/cases/:id` reload; 404.
- Screenshots of every page at 390x844 and 1440x900 into `review-round4/shots/`, plus contact sheets.
- A 120 fps recording of the journey (welcome -> report -> done, and welcome -> signup -> home) using `C:\Users\shubh\Projects\turant-intro\reference\tools\record_vt.py` (run with plain `python`, not `python -I`) into `review-round4/`.
- `review-round4/REPORT.md`: what was built, how each requirement was verified, known limits. Be honest about anything not verified.
- Commit in small commits. End each commit message with `Co-Authored-By: Codex <noreply@openai.com>`.

## Do not

Deploy, push, touch `round3` or other worktrees, edit `.vercel/` or `.env*`, print secrets, kill processes you did not start, use `taskkill /IM`, or add third-party runtime requests from the client (fonts and the model are self-hosted). Ports 4173, 4180, 4190 and 5191 are taken. Use 5300 for dev and 4300 for preview.
