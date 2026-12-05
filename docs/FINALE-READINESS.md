# Finale readiness review

Reviewed 4 Dec 2026 on branch `l2/turant-finale` (base `032ca01`), by reading `docs/ROUND3_PREP.md`, `demo/DEMO_SCRIPT.md`, `prototype/` and `brain/`, then running the app locally. The finale brief is not published yet, so everything below is judged against the existing Round 3 demo script.

## What was and was not tested

**Tested (this review):**

| Check | Result |
|---|---|
| `npm ci` in `prototype/` | OK |
| `vitest run`, 2 workers | **251 passed / 251** in 7 files (extract 206, outputs 25, letter 6, answer 6, chat 3, voice 3, choices 2) |
| `npm run build` (tsc + vite) | OK, 7.5 s. Bundle is `index-BQc1nkTy.js`, the same name as the live site and the freeze note |
| `node --test brain/brain.test.mjs` | **12 passed / 12** |
| Local dev and preview servers, Chrome at 390x844, touch | Home, sample story, typed Hinglish and Devanagari stories, offline reload, no horizontal scroll (scrollWidth = 390) |
| Live site, read-only, 2 requests | `GET /` 200 in 0.35 s. `GET /api/chat` returned `{"available":false}` after 3.1 s (see risk 1) |

**Not tested (say so if asked):**

- The agent itself (Claude replies, web search, `note_report`, `prepare_complaint`, the OTP refusal). It needs the brain server plus `NINEROUTER_API_KEY` and `TURANT_BRAIN_SECRET`. Only the unit tests of `brain/brain.mjs` ran.
- Real speech. Headless Chrome has no Google speech service and no real microphone. Voice paths were checked only with a fake recognizer and a fake audio device, so "Hindi spoken live" is untested here. Hindi and Hinglish were tested as typed text only.
- Spoken replies (`/api/tts`). Vercel serverless functions do not run under `vite`, so TTS and `/api/chat` were not exercised locally.
- Real phones, Safari, Firefox, and the venue network.
- In-page Whisper download and inference. I did not trigger a 100 MB model download.
- Playwright was used through a throwaway script outside the repo; there is no e2e suite in the repo.

**Code changes:** none. I found no clear, small, safe bug. Findings are operational risks, not defects.

## Observed behaviour worth knowing

- **Hinglish demo line works as typed text.** "Kal shaam saat baje customer care ke naam se call aaya, AnyDesk download karwaya, aur mere HDFC account se do lakh rupaye nikal gaye" gave `₹2,00,000, 3 Dec 7:00 pm (yesterday), Fake customer care, HDFC Bank`. The AnyDesk detail is not reflected in the scam type ("Fake customer care", not remote access). Have a line ready for it; do not claim it is captured.
- **Devanagari KYC line works.** `₹12,000, 9:00 pm (yesterday), Fake KYC / bank call, HDFC Bank`.
- **Guided mode** (`?mode=guided`, and the automatic fallback) loads, shows the sample flow and the typed flow, and reloads fully offline once the service worker is installed ("You are offline. Everything is saved on this phone.").
- **No-microphone-API browser** shows "Voice is off. Type below." instead of a dead button. Mic denied shows "The microphone is blocked…" and keeps the typing route.
- **Dates are relative to the laptop clock** ("yesterday" = 3 Dec here). A wrong laptop clock or timezone gives a wrong date on the complaint.

## Ranked risks

Severity: **High** = can wreck the demo, **Med** = visible hiccup, **Low** = cosmetic or only if asked. Time is an estimate for one person.

### 1. The agent runs on one team laptop and is down right now: High
- **Evidence:** On 4 Dec the live `GET /api/chat` returned `{"available":false}`, so the live site opens on the guided home, not "Hi, I'm Turant…". The architecture (`prototype/api/chat.ts`, `brain/start-brain.ps1`) is Vercel function → Tailscale Funnel → `brain/server.mjs` on a laptop → model gateway at `127.0.0.1:20128` (NineRouter) → Claude. Any of laptop sleep, lid closed, Wi-Fi change, Tailscale logout, gateway restart, plan usage ran out (it did on 30 Nov, 17:15 to 17:58) takes it down.
- **Reproduce:** `curl https://turant-voice.vercel.app/api/chat`. It must say `"available":true`.
- **Fix / mitigation:** Before the finale, start the brain on the machine that will be on stage's network, set power to never sleep, check `TurantBrain` scheduled task and Tailscale Funnel status, and confirm `available:true` at T-10 minutes and T-2 minutes. Keep the guided-flow demo rehearsed as an equal first-class plan (below).
- **Check the PUBLIC path, not localhost** (5 Dec: the brain was healthy on 127.0.0.1 while the Funnel's `:8443` route had vanished, so the live site had no agent). At T-10 and T-2 run both: `curl https://ztytzy.tail90da1b.ts.net:8443/health` must give `{"ok":true}`, and `curl https://turant-voice.vercel.app/api/chat` must give `{"available":true}`. `tailscale funnel status` must list `:8443 → http://127.0.0.1:8791` next to `:443`. `start-brain.ps1` now re-adds a missing `:8443` route every minute (it never touches `:443`); `harness/call_eval.mjs` refuses to run when either check fails.
- **A ~10 s pause before an answer is expected, not a hang** (5 Dec). Chrome sends every request to the site over an already-open HTTP/2 connection. Root cause, from a Chrome net-log (`harness/idle_probe.mjs --netlog`): on the home network, every open TCP connection to the Vercel edge address goes silent at the same moment. Packets are black-holed for 10 to 19 s, then a reset arrives. This happened to about 1 fetch in 6, at random, whether the connection was busy or idle. New connections to the same address work at once, which is why curl (a new connection each time) never sees it. It is not DNS, not IPv6, not a Windows network change, and not Chrome's settings. It looks like a path change between the ISP and Vercel's edge, so a phone on mobile data may well avoid it; that is untested. A request caught in it waits until Chrome gets the reset and re-sends it on a new connection. The answer then comes normally. The app has already said "Okay." by then; if nothing arrives by 12 s it sends once more, and the brain answers that from the same run (one run per turn id), so nothing is said or noted twice. **On stage: keep talking through a pause of up to ~15 s** ("it's checking"). Only after that, say "let me ask again" and repeat the question. Don't reload the page mid-call. **Which device:** run the live demo from a phone's Chrome (or the second laptop), on a network that is not this laptop's home Wi-Fi: mobile data, or the venue Wi-Fi tested early. That avoids the path these stalls were seen on, and keeps the brain laptop out of the demo path. A dev-set pass from a phone browser over mobile data was **not done** on 5 Dec (it needs a person with the phone): do it at least once before the finale. Never cut the app's waiting short: an earlier build that gave up at 5 s killed Chrome's own re-send and lost 4 of 13 answers.
- **Known: home-network dead-connection stall; mitigation = phone on mobile data.** (A retry on another origin would escape it, probed 5 Dec; not built before the finale, see JOURNAL.)
- **Presenter speaks each turn in one breath; no long mid-sentence pauses** (5 Dec). On the phone, Chrome's own recogniser gives live words, and then a pause after a statement ends the turn after 1.8 s (2.2 s at most); after a question, after 1.0 s. The harness passes 2.5 to 3.5 s pauses only because it runs the in-page Whisper, which holds the page while it transcribes and that time is not counted as silence; the phone path has no such cushion. Say the whole thing ("I lost 3,000 rupees from my SBI account, what do I do now?") without stopping to think, and don't read a long SMS aloud with pauses. If the turn ends early, Turant answers the first part; just continue on the next turn. **Untestable on this laptop:** Chrome's recogniser cannot be driven here (probe, 5 Dec: installed Chrome with a fake audio file, headless and headful, starts recognition and returns nothing, while the same fake device reaches `getUserMedia` at full level). The live-words path, including this pause limit, is part of Shubh's phone pass.
- **Owner time:** 20 min to bring up and verify; 15 min to add the guided-only rehearsal.

### 2. First 3 steps of the live script need the agent, with no stage-safe alternative inside the script: High
- **Evidence:** `docs/ROUND3_PREP.md` steps 0:20 (helpline question), 0:40 to 1:20 (card fills while it replies) and 2:40 (OTP refusal) are agent-only. If the home opens on the guided flow, the script has no matching step for 0:20 and 2:40, and the presenter has to improvise.
- **Fix:** Add a second column "if guided" to the demo table: 0:20 skip; 0:40 same story through "Tap to speak"; 2:40 replace with the line "the app never asks for an OTP, PIN or password; the red-team result is 33/33" on the deck. 
- **Owner time:** 15 min.

### 3. Speech recognition depends on Chrome's cloud service and the venue network: High
- **Evidence:** README "Known limitations": Web Speech needs network in Chrome; PREP doc says the same. Fallback is in-page Whisper, which on first use downloads **80 to 290 MB** (`src/lib/whisper.ts`; Hindi/English use a 100 MB model from huggingface.co, Telugu/Kannada/Tamil come from `turant-voice.vercel.app/models/…`). On a slow venue Wi-Fi this is minutes, mid-demo.
- **Observed (simulated):** with a recognizer that fails with `network` and a working mic, the screen kept saying "Listening… Tap the bar when you finish" with no sign of failure until the tap, after which the Whisper fallback would start. Not verified against a real network failure.
- **Reproduce:** Chrome DevTools → Network → Offline, then tap the mic.
- **Fix / mitigation:** Pre-warm on the exact stage laptop and Chrome profile: select Hindi, trigger the Whisper fallback once (or check the model is in the browser cache), then confirm the app works with Wi-Fi off. Use the phone hotspot as a second network. Do not demo on a fresh profile or an incognito window. Never demo a language other than the one warmed.
- **Owner time:** 30 min plus a 100 MB download beforehand.

### 4. Microphone permission and the wrong default device: High
- **Evidence:** Mic denied shows "The microphone is blocked…" (verified with a stub). Chrome asks per origin on first use; a laptop with a headset or a monitor mic as default input hears nothing and gives no error.
- **Reproduce:** Reset site permissions for `turant-voice.vercel.app`, reload, tap the mic.
- **Fix:** Grant the mic on the stage laptop beforehand and say one test sentence (already step 3 of the PREP doc). Check Windows sound input level. Close Zoom, Meet and any other app holding the mic. Use a wired headset mic if the room is noisy.
- **Owner time:** 5 min, repeat at the venue.

### 5. Agent rate limits can fire during rehearsal or if judges try the link: Med
- **Evidence:** `api/chat.ts`: 12 requests per minute per IP per function instance. `brain/server.mjs`: **20 per 10 minutes per IP** and **400 per hour for everyone**, 6 at once. The demo is about 6 turns, so one run is fine, but two back-to-back rehearsals from the same laptop leave little. If judges scan the QR on a slide and chat, the global cap is shared with the presenter. The user sees "busy".
- **Reproduce:** Send 21 chat turns in 10 minutes from one IP.
- **Fix:** Do not rehearse on the live site in the last 10 minutes; use a different network or wait. Raise `PER_IP` to 40 and `GLOBAL` to 1000 on the brain for the finale day (one line each in `brain/server.mjs`, needs a decision on model cost; I did not change it).
- **Owner time:** 5 min.

### 6. Automatic switch between agent and guided home can happen mid-demo: Med
- **Evidence:** `src/App.tsx`: if `/api/chat` health takes over 2.5 s the guided flow opens as home; a later "available" answer flips to the agent if the person has not started. A cold funnel plus a 4 s health timeout (`api/chat.ts`) makes this plausible. And after a model failure, `/health` reports unavailable for up to two minutes (`modelDownUntil`), so one slow reply can silently drop the next page load into guided mode.
- **Reproduce:** Slow the brain's `/health` to 3 s and load the page.
- **Fix:** Load the page, wait for the "Hi, I'm Turant…" screen, and do not refresh. If it opens in guided, wait 60 s (the answer is cached for a minute) and reload once; if still guided, switch to plan B. Open `?mode=guided` deliberately when you want guided.
- **Owner time:** none; add to the checklist.

### 7. Spoken replies (TTS) use an unofficial Microsoft endpoint from Vercel: Med
- **Evidence:** `api/tts.ts` uses `msedge-tts`, an unofficial endpoint, with a 9 s guard and a 7 s client timeout (`src/lib/voice.ts`). The PREP doc says the phone's own voice is the fallback. I did not test it. If it fails, voices change mid-demo or go silent, and the first sentence of each reply has a visible delay (a cold function plus a 9 s guard).
- **Fix:** Play a reply once before going on stage so the CDN caches the common fixed prompts (they are cached for a day, `s-maxage=2592000`). Turn laptop volume up; check the room speaker route (HDMI audio vs laptop).
- **Owner time:** 5 min.

### 8. Venue network quirks: Med
- **Evidence:** Captive portals, blocked WebSockets or `huggingface.co`, and proxy-rewritten TLS all break exactly the pieces above. The page needs `Cross-Origin-Embedder-Policy: credentialless` for in-page Whisper; a corporate proxy that strips headers would force single-threaded, slower Whisper.
- **Fix:** Test on the venue Wi-Fi at the tech check; join the hotspot as a backup. Install the PWA on the phone while on good network so it opens offline.
- **Owner time:** 10 min at the venue.

### 9. Mobile layout at 390 px: Low (verified OK)
- **Evidence:** Home, sample story and the typed flow at 390x844: no horizontal overflow, text readable. Hindi, Bengali, Tamil, Telugu, Marathi and Kannada layouts were not each screenshotted by me; the screens exist in `walk-shots` only for English, Hindi and the sample flow (kept outside the repo).
- **Fix:** Look at the language you will demo on a real phone once.

### 10. Wrong claim risk: Low to Med
- **Evidence:** The recording is 2:25 (`demo/turant_agent_demo_*.mp4` = 145.5 s), which matches "2:26". `demo/DEMO_SCRIPT.md` says a 1:52 target and `README` says "no backend, no login and no API keys", which is true for the Docker build but not for the live site (it has `/api/chat` and `/api/tts`). A judge reading both may ask. The honest answer is already in the PREP doc ("agent server runs on our team laptop").
- **Fix:** Say "the guided flow has no backend; the agent has one" if asked.
- **Owner time:** 0.

### 11. Date and clock: Low
- **Evidence:** Relative times ("yesterday", "never in the future") use the device clock. Tests cover it; a laptop with the wrong clock or timezone would show a wrong date.
- **Fix:** Check the clock in the 5-minute checklist.

### 12. Tooling note: Low
- `vitest 2.1.8` rejects `--maxWorkers=2` ("minThreads and maxThreads must not conflict"). Use `npx vitest run --poolOptions.forks.maxForks=2 --poolOptions.forks.minForks=1` instead. I left `package.json` unchanged.

## Fallback plan if the network or the API fails on stage

Decide in 5 seconds, in this order. Say each switch in one calm sentence; judges respect a team that handles failure well, and the PREP doc already tells the "30 Nov outage" story.

| Failure | You see | Do |
|---|---|---|
| Agent down (page opens on "Tap to speak") | Guided home | Run the guided demo: same Hindi story, "Tap to speak". Say: "When the AI isn't reachable, the same app runs step by step, fully on the phone." Skip 0:20 and 2:40 (risk 2). |
| Agent dies mid-demo | "busy" or offline notice | Tap to the guided flow (one tap from chat), continue with the card already filled. |
| Voice recognition fails (network, no words) | Stuck on "Listening…", mic notice | Tap "Type instead" and paste or type the Hindi story. The rest is identical. |
| Mic dead or not allowed | "microphone is blocked" | Same as above, or "No mic? See a sample", which plays the story through the real pipeline. |
| Venue Wi-Fi dead | Spinner, nothing loads | Switch to the phone hotspot. If that also fails, open the PWA installed on the phone (works offline, guided flow only), or the local Docker build if you brought it (`docker compose up`, no keys). |
| Everything fails | | Play the 2:26 video (`demo/turant_agent_demo_landscape.mp4`, a **local file** open in a second window, not only the YouTube tab) while you talk over the cuts. |

Prepare in advance: video file on the laptop and on a phone; the app installed on the phone as a PWA; `docker compose up` tested on the stage laptop with Docker running and the images pulled; the phone hotspot name and password written on a sticky note.

## 5-minute pre-demo checklist

Do these in order, at the venue, 10 to 5 minutes before going on.

1. **Power and clock** (30 s): plugged in, sleep off, correct date and time zone, notifications silenced, volume up.
2. **Brain** (60 s): run `curl https://turant-voice.vercel.app/api/chat`. `"available":true` means the agent is up. If it says false, check the brain laptop (is it awake, is `TurantBrain` running, is Tailscale connected) once, then decide plan A or B.
3. **Open the site once** in the Chrome profile you warmed, on the right network, and wait for "Hi, I'm Turant…" (agent) or "Tap to speak" (guided). Do not reload after this.
4. **Language** (15 s): "Speaking …" set to Hindi.
5. **Mic** (30 s): tap the mic, say one sentence, see the words. Tap the bar to finish.
6. **Voice out** (15 s): play one reply or prompt and hear it from the room speaker.
7. **Backups open** (30 s): the video file ready in a second window, the guided URL `https://turant-voice.vercel.app/?mode=guided` in a second tab, the phone hotspot on and known.
8. **Do not**: rehearse the full script on the live site now (rate limits, risk 5), refresh at random, or open DevTools.
9. **Say out loud** the one weak spot first if asked (Bengali, accented speakers, UPI IDs read aloud): the PREP doc has the numbers.

## Suggested decisions for the team

- Who watches the brain laptop on the day, and from where? (Risk 1.)
- Raise the brain's per-IP and global limits for the finale? (Risk 5.) Costs more model usage.
- Does the finale allow a laptop of our own on its network? The brief is not out, so confirm network, power and screen mirroring rules once it is.
