# Brain + agent workflow brief (overnight, 12 Dec)

Builder: Codex gpt-6.2-astra. Worktree `C:\Users\shubh\Projects\bfb-brain`, branch `brain` (cut from `voice-acc` 6f9ed8e). App in `./prototype`, brain service in `./brain`.
**Hard deadline: everything committed by 04:35 IST.** Check the clock (`date`) often. Commit after every working step so a cut-off still leaves value. At 04:35 stop, commit, and write your notes.

## Why
The owner tested the live app: "when I ask something different, it just plays prewritten scripts". Root cause: the brain (`brain/server.mjs`, Claude Sonnet 5.5 through the owner's local 9Router at `http://127.0.0.1:20128/v1`, model `cc/claude-sonnet-5-5`) only ran behind a Tailscale Funnel that was removed for security. Vercel functions cannot reach the laptop, so `/api/chat` and `/api/call` are offline and the app falls back to fixed questions.
The owner's decision: at the finale the laptop is open, so **use the local 9Router with Sonnet 5.5 as the brain**. Vercel AI Gateway is not available (no card). Do not use any other key.

## Work, in this order

### 1. Browser talks to the local brain directly (highest priority)
- `brain/server.mjs`: add browser-facing routes (for example `POST /v1/chat`, `POST /v1/call`, `GET /v1/health`) that need no secret but only answer when the `Origin` header is in an allowlist: `https://turant-app.vercel.app`, `https://turant-voice.vercel.app`, `http://localhost:4400`, `http://127.0.0.1:4400`, `http://localhost:5400`, plus `BRAIN_ALLOWED_ORIGINS` from env. Proper CORS preflight, including `Access-Control-Allow-Private-Network: true` for Chrome's private/local network access checks. Keep binding to 127.0.0.1 only. Keep the existing secret-protected routes working. Keep rate limits and body size limits.
- The 9Router key comes only from `NINEROUTER_API_KEY` in the environment. Never print, log or commit it.
- Verify the model call works live against 9Router (`stream:false` is known to be required for plain replies; check whether the streamed call path still works, and if not, simulate sentence streaming from the full reply).
- Client: a brain resolver. Order: the site's own `/api/chat` / `/api/call` if they report available; otherwise the local brain at `VITE_LOCAL_BRAIN_URL` (default `http://127.0.0.1:8791`) after a quick health check (short timeout, cached, re-checked when the call starts). Only if both fail, the guided fixed flow, with a plain line saying the assistant is offline. Show a small status chip ("Assistant online" / "Assistant offline").
- `brain/start-demo.ps1` (and an npm script) that: loads `NINEROUTER_API_KEY` from the user environment, checks 9Router answers, starts the brain **in a visible window**, builds and serves the app at `http://localhost:4400` as a backup demo URL, and prints both URLs. No Tailscale, no Funnel, no network or firewall changes, never delete `%USERPROFILE%\.turant-funnel-off`.

### 2. Off-script conversation that really works
- Run at least 20 off-script turns live (English, Hindi, Hinglish): "what is UPI?", "can the police get my money back?", "I also lost my wallet", "my son did it", "is 1930 free?", a joke, an angry user, a user who changes the amount, a user who asks the assistant to call someone. The assistant must answer the actual question briefly, then steer back to the report. Record latency (median, p90) and pass/fail per turn in `harness/BRAIN_LIVE.md`.

### 3. Agent workflow: the assistant performs actions, not only guides
The assistant proposes an action; the UI shows an action card with what will happen; the user taps to confirm; the app does it. Nothing irreversible happens without a tap. Implement as brain tools that return structured action proposals, executed client-side:
- **Fill the report** from the conversation (amount, date, UTR, bank, UPI ID, suspect number), each field marked "from your words" for the user to confirm.
- **Call 1930**: `tel:1930` with an on-screen script of what to say, built from the report.
- **Prepare the cybercrime.gov.in complaint**: a ready-to-paste complaint text plus a step list, copy buttons per field, and a button that opens https://cybercrime.gov.in in a new tab. Never claim it was filed.
- **Bank dispute message**: a dispute/chargeback email or letter to the user's bank, `mailto:` with subject and body prefilled, plus copy.
- **Block steps**: a checklist to block UPI / card / net banking for the named bank, using only sourced numbers in `brain/helplines.json`; if a bank is not there, say to use the number on the back of the card or the bank's official app.
- **Follow-up reminder**: downloadable `.ics` calendar reminder (for example "check complaint status in 3 days") and a share-to-family message (Web Share API, falling back to WhatsApp share link).
- **Save the case** to the existing case store.
Put new UI in new component files (for example `src/components/actions/*`). Keep edits to existing screens minimal (a mount point and a callback), because another branch is restyling every screen and we merge afterwards. Style action cards with the existing CSS variables so the restyle carries over.

### 4. Tests
Unit tests for the origin allowlist, CORS/PNA preflight, the brain resolver fallback order, each action builder (complaint text, mailto, ics, tel) and that no action runs without confirmation. `npm test` and `npm run build` must pass in `prototype/`. Brain tests (`node --test brain/`) must pass.

## Rules
English UI only. Never print, log or commit secrets or `.env` contents. CPU at or below 75%, heavy jobs at BelowNormal priority, one at a time, no unbounded loops. Do not deploy, push, touch other worktrees or the intro repo, kill processes you did not start, or use `taskkill /IM`. Ports 4173, 4180, 4190, 4300, 5191, 5300 are taken; use 4400/5400 here, and 8791 for the brain. Only sourced facts (1930, cybercrime.gov.in, helplines.json). Never ask for OTP/PIN/CVV. Commit in small commits ending with `Co-Authored-By: Codex <noreply@openai.com>`. Final notes: `docs/BRAIN_AGENT_NOTES.md` (what works, measured numbers, what is unverified, how to start the demo).
