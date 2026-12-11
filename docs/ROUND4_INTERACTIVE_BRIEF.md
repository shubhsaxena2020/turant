# Round 4b brief: make every app page interactive, 3D and alive

Builder: Codex gpt-6.2-astra. Branch `round4`, worktree `C:\Users\shubh\Projects\bfb-round4`. Live now at https://turant-app.vercel.app (the owner tested it).
The intro site (https://turant-intro.vercel.app, repo `C:\Users\shubh\Projects\turant-intro`) is the quality bar. The owner says it is "perfect for now": do not edit it. Every page of the app must now reach that level. The goal is an award-level product that wins the finale on Sun 13 Dec.

## What the owner found (his words, summarised)

1. Welcome ("Lost money to a scam?"): unreactive. The head just floats; it does not follow the mouse, and nothing responds. Plain, not user friendly.
2. "Sign in" and "Create account" sit at the bottom left. They must always be in the top bar, top right, just left of the "Call 1930" pill, and they must be attractive and noticeable.
3. "Tell us what happened" (/report) and the rest of the report flow still feel like the old theme: unreactive, common, not great.
4. He wants, on every app page: interactivity, animation, motion graphics, 3D models of different things, 3D effects, motion effects and a 3D flow between pages.

## Hard boundaries (another Codex run is changing the voice engine in parallel)

Do NOT edit: `src/lib/speech.ts`, `src/lib/whisper.ts`, `src/lib/useListen.ts` (except reading existing exports), `src/lib/call.ts`, `src/lib/brain.ts`, `src/lib/voice.ts`, `src/lib/extract.ts`, `src/lib/case.ts`, `src/lib/caseStore.ts`, anything under `api/`, `server/` or `brain/`. React to voice state only through `src/head/activity.ts` and the props and state the screens already have. Keep every `data-testid` and all report and case behaviour. All existing unit and e2e tests must still pass.

## Global system

- **Top bar on every page**: logo · (signed out) "Sign in" ghost pill + "Create account" filled lilac pill · "Call 1930" · Menu. Signed in: an avatar pill with the first name that opens the profile. On phones the bar stays compact: an icon-plus-label "Sign in" pill sits left of "Call 1930", and "Create account" is in the menu and on the welcome page. Never hide sign-in deep in the page again.
- **One persistent 3D stage** behind all pages (already exists), now with a 3D flow: the head flies, turns and rescales between pages with GSAP (shared-element feel), and the page content arrives with clip-path or mask reveals timed to the head's move. Never a hard cut.
- **The head is alive everywhere**: it follows the cursor with eased look-at on desktop, and follows touch drag and (with permission, opt-in button) device tilt on phones. It blinks and glances when idle. It looks at whatever the user hovers or focuses (buttons, inputs). Click or tap it to cycle the four faces with the changer effect and a small squash-and-stretch. It reacts to state: listening (audio-reactive rings and pulse), thinking (scan line), success (happy bounce), error (head shake).
- **More original 3D models**, made procedurally in three.js or exported from Blender with our own script (`C:\Users\shubh\Projects\turant-intro\site\3d\build_head.py` shows the style). Same material language as the head (soft white plastic, violet and ember accents): a rupee coin stack (amount), a phone with a 1930 screen (call), a folded complaint document (report), a shield with a tick (done), a bank building block (bank), a small clock (time). Use them where the content is about that thing, with motion (spin in, settle, idle float). Keep the total extra 3D under about 300 KB gzipped and lazy-loaded.
- **Micro-interactions**: magnetic primary buttons, hover tilt on cards, a custom cursor ring on desktop that grows over interactive things, ripple or press feedback on every tap, `navigator.vibrate` short pulses on key mobile actions (start or stop listening, field confirmed, complaint ready), and number tickers for amounts.
- **Motion language**: GSAP with SplitText headline reveals, staggered list reveals, scroll-linked parallax where pages scroll, and Lenis on long pages. One orchestrated entrance per page plus responsive motion to user actions. No random decorative motion that distracts during reporting.
- **Theme**: the intro's dark, rich look (ink, violet glow, grain, ember accents) across the app. The flat cream panel on /report reads as "old theme": replace it with the intro's dark stage, cream text and cream cards where contrast needs it. Keep AA contrast.

## Page by page

- **/ Welcome**: the head centre stage on a glowing plinth, reacting to the cursor and the CTA hover (it leans towards "Report a fraud now"). The headline types or reveals in. A row of three tappable 3D chips previews the flow (Speak, Check, Report) and makes the head show that face. Sign in and Create account are in the top bar (see above), and also as secondary links under the CTA.
- **/report, Speak ("Tell us what happened")**: the mic is a large glowing orb (3D or shader) that breathes. Tapping it zooms the head in and starts listening. While listening, words appear live with a word-by-word reveal. Recognised facts (amount, bank, time, scam type) pop out as chips that fly into a checklist rail with the matching 3D icon (coin, bank, clock). The language switcher is a polished pill with flags-free labels.
- **Listen**: audio-reactive rings and particles around the head driven by the input level, a live waveform, and clear status ("Listening", "Got it", "Didn't catch that, try again").
- **Check**: each field is a card that flips or ticks in. "Change" opens an animated sheet. The amount uses the coin model and a number ticker.
- **Document and Call**: the complaint assembles like a document being written (lines draw in) with the 3D document model; the call script shows with the 3D phone; the copy and WhatsApp buttons give satisfying feedback.
- **Done**: a short celebration of the head with the shield model; no confetti spam.
- **Chat and call agent screens**: message bubbles animate in; the head lip-syncs to speaking (screen bars) and shows "thinking" while waiting.
- **Sign in, Create account, Profile**: split layout with the head on one side watching the form. It looks at the field in focus, covers its eyes while the password field is focused (a playful touch), and nods on success or shakes on error. Inline validation with motion.
- **Home**: open cases as 3D-tilt cards with the next action, profile completeness as an animated ring, and the head greets by name.
- **My cases, 404**: animated lists; the 404 head looks around searching.

## Performance and accessibility (unchanged requirements, still strict)

DPR caps and the fps watchdog stay. Pause rendering when hidden. Cap at 30 fps while the mic is recording or Whisper is transcribing. Lazy-load all 3D. Poster fallback when WebGL fails. `prefers-reduced-motion` turns all motion into fades and stills the head. Keyboard and focus visible, 44px targets, works at 360px width, no horizontal overflow.

## Verification before you finish

- `npm test`, `npm run build` and `npm run test:e2e` pass (fix selectors only if the DOM changed, never weaken assertions).
- Screenshots of every page and report state at 390x844 and 1440x900 in `review-round4/shots-4b/` with contact sheets.
- 120 fps recordings (`C:\Users\shubh\Projects\turant-intro\reference\tools\record_vt.py`, plain `python`) of: welcome with mouse movement and CTA hover; the guest report journey; sign up to home. Into `review-round4/`.
- A CPU-throttled (4x) phone frame-time measurement on /report while "listening" (simulated input level), recorded in `review-round4/performance-4b.json`.
- Update `review-round4/REPORT.md` with a 4b section. Commit in small commits ending with `Co-Authored-By: Codex <noreply@openai.com>`.

## Do not

Deploy, push, edit the intro repo or other worktrees, touch `.vercel/` or `.env*`, print secrets, kill processes you did not start, or use `taskkill /IM`. Ports 4173, 4180, 4190, 4400, 5191 and 5400 are taken; use 5300 and 4300. Keep CPU at or below 75%: one heavy job at a time.
