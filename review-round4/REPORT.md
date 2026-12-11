# Turant · Round 4 review

Round 4 opens at a welcome screen. Guests can start a local report in one tap. Account holders can reuse profile details, check the next action for a saved case, and return to their complaint. Account deletion keeps reports unless the person explicitly selects the option to delete them.

## Routes and data

| Route | Behaviour |
| --- | --- |
| `/` | Report immediately, call 1930, sign in, create an account, continue a local report, or continue to a signed-in dashboard. |
| `/report` | Opens the AI conversation when the agent is available. Guided mode offers speech or typing, review, correction, a call script, a written complaint and follow-up tracking. The typed journey works offline after the app has loaded. |
| `/signin`, `/signup` | Email and password. Signup leads to `/profile?welcome=1`, with a skip link. There is no password reset or email delivery. |
| `/home` | Profile completeness, open device cases, the next action for each case, and links to 1930, the portal and the intro. |
| `/profile` | Edit optional contact details, bank, speech language and voice replies. Export the profile as JSON, sign out here or everywhere, or confirm deletion by typing DELETE. Cached details are read-only offline. |
| `/cases`, `/cases/:id` | Local case history and a pinned document. The current case can be opened explicitly. Legacy version links and report query settings also work. |
| Unknown route or missing case | Recovery links to the welcome screen, reporting and local cases. |

Your reports are saved only on this phone. Your account only keeps your profile. The account API handles authentication and profile data and receives no reports, transcripts, amounts, UTRs or audio. The browser may send speech to its recognition service. Whisper transcribes on the device after fetching its model. Neural replies use `/api/tts` and fall back to the device voice. The optional AI conversation and hands-free call send conversation turns and relevant report fields to `/api/chat` and `/api/call`. The agent can research the web and return sources. Calling 1930, opening the portal and sharing to WhatsApp remain explicit user actions.

The first Round 4 build incorrectly applied the account-storage rule to speech and AI. It required local recognition, removed neural replies, replaced both agents with local prompts, and made the build fetch every Whisper model. The correction restores the Round 3 speech and agent paths from `ca79b2d`, including language selection, cancellation, the streaming call and guided fallback. The Round 4 voice-replies preference still applies.

A new report snapshots the signed-in user's contact details. Before copying, each personal field can be edited or cleared separately. The profile's primary bank is labelled separately from the incident bank. The existing case and case-store implementations and all pre-existing unit tests are unchanged from the Round 3 baseline.

## Build and verification

| Check | Result |
| --- | --- |
| Unit suite | 317 tests passed. The previous suite had 315, including nine account tests. Two new cases start unprefixed and prefixed Web Speech recognizers without a local-processing API. |
| Production build | Plain `npm run build` ran TypeScript and Vite without fetching models. The generated service worker listed 24 precache entries, with zero speech models. The SPA rewrite matched report and case routes and excluded API and model paths. |
| PostgreSQL | Applied the migration twice to a disposable local instance. Verified signup, signin, profile update, rotation, replay, signout-all, deletion and cascading removal of profiles and refresh tokens. |
| Browser matrix | The port 4300 production-preview journeys passed in Chromium at 390×844 and 1440×900 and in Playwright WebKit with iPhone 13 emulation. The test starts a fresh in-memory account server per browser and uses a three-second access-token lifetime. |
| AI conversation | The browser opens the agent from the report route after a successful availability probe, posts the typed question to a mocked `/api/chat`, and displays the returned answer and source site in all three browser configurations. |
| Account journey | Signup and profile completion, dashboard, signed-in report, editable and removable complaint prefill, profile export, session restoration on reload, signin after signout, signout-all and account deletion. |
| Local reporting | Typed guest report through confirmation and the call script to the document. Reloaded a pinned case by URL. Went offline after the service worker took control, completed another report, and reopened local history. |
| Multi-tab regression | In desktop Chromium, two editors started from the same version. Confirming the second edit was refused. A pinned tab refused stale clipboard and WhatsApp actions, then opened the current version. |
| Speech and rendering | The correction rechecked browser-recognizer selection with unit tests. The original Round 4 run measured mobile canvas DPR 1.3 at a simulated DPR of 2, about 20 fps during a microphone sample, and two byte-identical reduced-motion captures. Its synthetic microphone check used the superseded same-origin English model configuration. |
| Accessibility | An axe WCAG A/AA scan at 360px reported no violations on welcome, signin, signup, report entry, cases and 404. The browser checks also cover horizontal overflow, keyboard menu dismissal, focus restoration and the WebGL-loss poster. |
| Privacy and assets | The journeys check that account requests exclude the fictional incident markers. They also check that the typed journeys and visual assets make no third-party requests. In the original review, the client bundle contained no account signing or database configuration identifiers, and the local GLB hash matched the intro model. |
| Recordings | The intro's original `record_vt.py` captured real UI interactions using its virtual clock. Each film contains 780 frames over 6.5 seconds at 120 fps. The recorder checks the final screen and ffprobe verifies the frame count and rate. |

## Review materials

The screenshots, contact sheets and recordings below document the original Round 4 review. The verification table records the voice and chat correction.

- [Desktop contact sheet](1440x900-contact.jpg) and [mobile contact sheet](390x844-contact.jpg)
- [30 individual screenshots](shots/) covering 15 pages and report states at each viewport size
- Two 1440×900 recordings at 120 fps, the [guest report journey](report-120fps.mp4) and the [account journey](account-120fps.mp4)

## Reproduce locally

From `prototype`, install with `npm ci --ignore-scripts`. Set `JWT_SECRET` in the server environment to a randomly generated secret of at least 32 bytes. For PostgreSQL, also set `DATABASE_URL` and run `npm run db:migrate`. Without a database URL the local account store lasts for one server process. Production accounts need persistent PostgreSQL shared by the functions.

Use `npm run dev -- --port 5300 --strictPort` for development. For production assets, run `npm run build` and `npm run preview -- --port 4300 --strictPort`. Vercel uses the plain npm build. Whisper gets public models from Hugging Face and the Turant-hosted Telugu, Kannada and Tamil models from `/models/turant/`. To prepare those three models locally, run `npm run models:fetch` separately. The Round 3 Dockerfile runs the fetch script explicitly. Typed reporting needs no model.

Run `npm test`, then `npm run test:e2e` with port 4300 available. The browser runner needs Python Playwright, its full Chromium browser, WebKit and Python cryptography for WebKit's temporary localhost HTTPS certificate. `python e2e/listener.py` captures the fictional demo while listening. `python e2e/sheets.py` rebuilds the contact sheets using Pillow. `python e2e/record.py` uses the intro checkout, Chrome and ffmpeg to recreate both recordings.

## Verification limits

The correction used a mocked chat endpoint and browser recognition constructors. Live AI research, neural audio playback, actual microphone transcription with the restored model sources, and production deployment were not verified in this pass.

Browser verification used emulated viewports on Windows. The WebKit offline check covers the loaded app and navigation through its menu. A separate attempt to hard-navigate directly to a case URL while offline encountered an internal error in the Windows WebKit test port. Online deep-link reload and Chromium offline deep-link navigation are covered separately. Physical iPhone microphones, every recognition language, real helpline calls and live portal submissions were outside the verification run.

The intro hand-off was read from the separate intro checkout. Work was local to Round 4. Vercel and managed PostgreSQL deployment behaviour still requires a deployment check.

## Round 4b interactive review

The top bar keeps account access next to Call 1930. On phones, Create account is available on Welcome and in the menu. Signed-in users can open Profile from their first-name pill. The same WebGL scene stays mounted across routes and report steps. The head tracks the pointer, keyboard focus, touch drags and opt-in device orientation. The Welcome previews and the head itself switch its face.

Guided reporting shows interim words, a live waveform and illustrated fact chips. A worker computes provisional facts from the current transcript. Accepted answers continue through the existing report and case paths. The review screen animates the amount in its original currency. The complaint, call script and completion screen use document, phone and shield models. The six model illustrations occupy 10,114 bytes together. Their interactive geometry loads with the scene, whose complete production chunk is 173.31 kB gzipped, including Three.js and the head renderer.

### Browser and visual checks

The page-group commits each passed all 317 unit tests. The production build passed TypeScript and Vite. Chromium exercised the guest, account, offline, multi-tab and case journeys at 390 × 844 and 1440 × 900. WebKit exercised the iPhone journey. Automated axe checks found no WCAG A/AA violations on the 14 primary captures at each Chromium size. The mobile suite checked horizontal overflow at 360 px. Additional browser checks exercised face selection by keyboard, the Welcome preview buttons, the phone tilt switch and a stationary desktop head under reduced motion. Chromium also verified the poster after losing its WebGL context.

The screenshots cover 30 states per size, including offline reporting, interim recognition, transcription, confirmation, microphone denial, the edit sheet and keypad, chat waiting and reply states, a call conversation, password validation, and missing-case recovery. The transcription capture uses a generated audio signal and holds the model request. The conversation and permission-error captures use local browser fixtures. [Phone contact sheet](shots-4b/390x844-contact.jpg) · [Desktop contact sheet](shots-4b/1440x900-contact.jpg) · [Individual captures](shots-4b/)

### Listening performance

At 390 × 844 and device scale factor 2, Chromium ran the built-in fictional speech demo under 4× CPU throttling. During a 2.15-second sample the head rendered 46 frames, averaging 20.91 fps. The median interval was 47.65 ms and the 95th percentile was 77.10 ms. Browser animation callbacks averaged 47.37 fps over the same measurement. The renderer lowers its pixel ratio during microphone activity and retains its 30 fps cap. The measurement describes this emulated run. Physical phone sensors and live microphone recognition were outside it. [Frame-time data and test configuration](performance-4b.json)

### Virtual-time recordings

The intro checkout's original recorder captured one frame per virtual 1/120 second. Each recording checks its destination before encoding. The Welcome check requires a live canvas and a hovered report button. The guest check requires the written complaint, and the account check requires Home. FFprobe verified H.264, 1440 × 900 and a 120/1 frame rate for all three files.

| Recording | Duration | Frames |
| --- | ---: | ---: |
| [Welcome, pointer tracking and CTA hover](welcome-4b-120fps.mp4) | 3.0 s | 360 |
| [Guest report through the written complaint](report-4b-120fps.mp4) | 6.5 s | 780 |
| [Create account through Home](account-4b-120fps.mp4) | 6.5 s | 780 |

From `prototype`, run `npm test`, `npm run build` and `npm run test:e2e` in order. To include axe in the Chromium capture pass, set `TURANT_AXE` to a local copy of `axe.min.js`. Run `python e2e/listener.py` for supplemental states and the frame-time measurement, then `python e2e/sheets.py` for the contact sheets. Run `python e2e/record.py` for the three films. Each browser tool starts its own disposable preview on port 4300 and should run separately.
