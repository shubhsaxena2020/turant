# Turant · Round 4 review

Round 4 opens at a welcome screen. Guests can start a local report in one tap. Account holders can reuse profile details, check the next action for a saved case, and return to their complaint. Account deletion keeps reports unless the person explicitly selects the option to delete them.

## Routes and data

| Route | Behaviour |
| --- | --- |
| `/` | Report immediately, call 1930, sign in, create an account, continue a local report, or continue to a signed-in dashboard. |
| `/report` | Guided speech or typing, review, correction, call script, written complaint and follow-up tracking. The conversation and hands-free views also use local extraction. |
| `/signin`, `/signup` | Email and password. Signup leads to `/profile?welcome=1`, with a skip link. There is no password reset or email delivery. |
| `/home` | Profile completeness, open device cases, the next action for each case, and links to 1930, the portal and the intro. |
| `/profile` | Edit optional contact details, bank, speech language and voice replies. Export the profile as JSON, sign out here or everywhere, or confirm deletion by typing DELETE. Cached details are read-only offline. |
| `/cases`, `/cases/:id` | Local case history and a pinned document. The current case can be opened explicitly. Legacy version links and report query settings also work. |
| Unknown route or missing case | Recovery links to the welcome screen, reporting and local cases. |

The account API accepts profile and authentication data. Incident fields, transcripts and audio stay on the device. The new journey uses on-device speech recognition and local speech synthesis. The optional round-three cloud conversation was replaced in the active UI with the local question queue. Live web research is unavailable in that conversation. Calling 1930, opening the portal, and handing text to WhatsApp remain explicit user actions.

A new report snapshots the signed-in user's contact details. Before copying, each personal field can be edited or cleared separately. The profile's primary bank is labelled separately from the incident bank. The existing case and case-store implementations and all pre-existing unit tests are unchanged from the Round 3 baseline.

## Build and verification

| Check | Result |
| --- | --- |
| Unit suite after each stage | 306 passed after the shell, 313 after the API, pages and report restyle, and 315 in the final suite. Nine account tests cover password storage, JWT expiry, concurrent rotation, replay, revocation, rate limits, validation, deletion, and origin, header and JSON requirements. |
| Production build | TypeScript and Vite passed. The hosted build prepares six model bundles covering seven languages. Two oversized decoder files are split into ONNX external data. The largest prepared speech asset is 92,281,426 bytes. |
| PostgreSQL | Applied the migration twice to a disposable local instance. Verified signup, signin, profile update, rotation, replay, signout-all, deletion and cascading removal of profiles and refresh tokens. |
| Browser matrix | Production-preview journeys run in Chromium at 390×844 and 1440×900 and in Playwright WebKit with iPhone 13 emulation. The test starts a fresh in-memory account server per browser and uses a three-second access-token lifetime. |
| Account journey | Signup and profile completion, dashboard, signed-in report, editable and removable complaint prefill, profile export, session restoration on reload, signin after signout, signout-all and account deletion. |
| Local reporting | Typed guest report through confirmation and the call script to the document. Reloaded a pinned case by URL. Went offline after the service worker took control, completed another report, and reopened local history. |
| Multi-tab regression | In desktop Chromium, two editors started from the same version. Confirming the second edit was refused. A pinned tab refused stale clipboard and WhatsApp actions, then opened the current version. |
| Speech and rendering | A synthetic English microphone recording produced ₹5,000 in the live report letter using the same-origin Whisper encoder and decoder. At a simulated device-pixel ratio of 2, the mobile canvas used 1.3. During one microphone sample it drew about 20 frames per second. Two reduced-motion head captures matched byte for byte. |
| Accessibility | An axe WCAG A/AA scan at 360px reported no violations on welcome, signin, signup, report entry, cases and 404. The browser checks also cover horizontal overflow, keyboard menu dismissal, focus restoration and the WebGL-loss poster. |
| Privacy and assets | Browser checks reject unexpected third-party requests and report markers in outgoing request bodies. The client JS build contains no account signing or database configuration identifiers. The local GLB's SHA-256 matches the intro model. |
| Recordings | The intro's original `record_vt.py` captured real UI interactions using its virtual clock. Each film contains 780 frames over 6.5 seconds at 120 fps. The recorder checks the final screen and ffprobe verifies the frame count and rate. |

## Review materials

- [Desktop contact sheet](1440x900-contact.jpg) and [mobile contact sheet](390x844-contact.jpg)
- [30 individual screenshots](shots/) covering 15 pages and report states at each viewport size
- Two 1440×900 recordings at 120 fps, the [guest report journey](report-120fps.mp4) and the [account journey](account-120fps.mp4)

## Reproduce locally

From `prototype`, install with `npm ci --ignore-scripts`. Set `JWT_SECRET` in the server environment to a randomly generated secret of at least 32 bytes. For PostgreSQL, also set `DATABASE_URL` and run `npm run db:migrate`. Without a database URL the local account store lasts for one server process. Production accounts need persistent PostgreSQL shared by the functions.

Use `npm run dev -- --port 5300 --strictPort` for the development server. For production assets, run `npm run build` and `npm run preview -- --port 4300 --strictPort`. The build prepares the speech weights under the git-ignored `public/models` directory. Run `npm run models:fetch` before the first local development microphone session. For hosted packaging, the configured build command runs `python3 scripts/hosted-build.py`. It uses the repository’s existing ONNX splitting helper and installs the packager in a temporary directory if large assets need splitting. The browser downloads only the model needed for the selected speech language. Typed reporting works before that download.

Run `npm test`, then `npm run test:e2e` with port 4300 available. The browser runner needs Python Playwright, Chromium, WebKit and Python cryptography for WebKit's temporary localhost HTTPS certificate. `python e2e/listener.py` captures the fictional demo while listening. `python e2e/sheets.py` rebuilds the contact sheets using Pillow. `python e2e/record.py` uses the intro checkout, Chrome and ffmpeg to recreate both recordings.

## Verification limits

Browser verification used emulated viewports on Windows. The WebKit offline check covers the loaded app and navigation through its menu. A separate attempt to hard-navigate directly to a case URL while offline encountered an internal error in the Windows WebKit test port. Online deep-link reload and Chromium offline deep-link navigation are covered separately. Physical iPhone microphones, every recognition language, real helpline calls and live portal submissions were outside the verification run.

The intro hand-off was read from the separate intro checkout. Work was local to Round 4. Vercel and managed PostgreSQL deployment behaviour still requires a deployment check.
