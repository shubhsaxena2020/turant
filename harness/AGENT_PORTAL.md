# Portal autopilot

## Using the mission

Open a saved recovery case, select its cybercrime portal reporting step, and expand **Review the details to share**. The card shows the case version, narrative, amounts, source banks, dates, references and any suspect phone number it will use. **Local practice portal** is the default. Voice and chat can offer the same card through `propose_action` with the mission intent `portal_autopilot`. Only a tap starts the browser.

The laptop opens an isolated Chromium session. Read the complaint terms and accept them personally. Enter your own mobile number in the card, then type the OTP and your answer to the displayed captcha. The practice portal sends no SMS and asks you to choose a practice code. Each mapped field is read back. The phone polls the laptop every three seconds for the current screenshot and activity. A missed field, conflicting value, required attachment or unfamiliar control pauses filling. Use the same laptop window to resolve it and select **continue** on the phone.

**Final submission belongs to the person in the laptop browser.** At preview the engine switches to observation. Rehearsal ends there, with the final control disabled. After a live user submits, a recognised confirmation heading or success alert and a single labelled numeric complaint ID or acknowledgement enable a review card. Confirming that card records the reference against the portal and the case version. If the reference only arrives by SMS or email, the existing mission outcome form accepts it manually.

## Public portal and field map

Checked on 13 December 2026. Public observations used the English complaint flow; the authenticated government pages require the person's login.

| Source | What it establishes | How the implementation uses it |
| --- | --- | --- |
| [Current NCRP home](https://cybercrime.gov.in/home) | Chromium rendered version 2.0. The public **Register a Complaint** entry opened a filing-terms dialog and checklist on the same URL. The checklist calls for incident time and a narrative of at least 200 characters, identity proof, evidence and financial transaction details. It lists optional suspect information. | Fixed starting URL and public terms gate. The field map uses the incident description/time, originating bank or wallet, transaction ID, date, amount and an explicitly labelled suspect mobile field. Personal identity, source files and missing facts are entered directly on the portal. |
| [Current FAQ](https://cybercrime.gov.in/faq) | The other-cybercrime guidance describes a valid Indian mobile number and OTP. It describes a portal confirmation and delivery of a complaint reference by SMS/email. | A fresh runtime number for each session. A confirmation that only supplies a message leaves the reference pending. |
| [Separate public Login link](https://cybercrime.gov.in/login-terms-conditions) | In this visit the page displayed Cyber Volunteer Program terms. | The complaint flow uses the homepage filing dialog. |
| [Current User Login](https://cybercrime.gov.in/login) | The public complaint site's navigation exposed this route. A read-only Chromium visit rendered Mobile Number, Get OTP, OTP, Captcha Text, a captcha image, a Captcha input and Login on the same page. The input names were `Mobile`, `OTP` and `captcha`. | The simulator shows the three fields together. The engine matches their public placeholders, requests the OTP only after a tap with a runtime number, and relays the two answers separately. No credentials were entered on the live page. |
| [Earlier citizen login and checklist](https://cybercrime.gov.in/Webform/Crime_AuthoLogin.aspx) and [manual index](https://cybercrime.gov.in/webform/Citizen_Manual.aspx) | The indexed earlier login also describes the mobile number, OTP and image captcha. The legacy paths now render the v2 page-not-found view. | Historical material is used alongside the current public checklist. |
| [Official Other Cyber Crime manual, login and form](https://cybercrime.gov.in/UploadMedia/MHA-CitizenManualReportOtherCyberCrime-v10.pdf#page=10) and [financial fraud fields](https://cybercrime.gov.in/UploadMedia/MHA-CitizenManualReportOtherCyberCrime-v10.pdf#page=40) | The indexed official manual describes the financial fraud category, incident, suspect and complainant sections, payment fields, preview, and a distinct final confirmation action. It calls the resulting identifier a complaint ID. The older [Delhi financial-fraud instructions](https://cybercrime.gov.in/uploadmedia/instructions_citizenreportingcyberfrauds.pdf) also discuss acknowledgements. Both direct PDF requests served an HTML shell during this check. | The simulator follows those sections. English accessible names, button order after login, repeated transaction groups, captcha timing and receipt markup are assumptions pending a real user's walkthrough. The Delhi handout is not used to infer nationwide form requirements. |

The simulator preserves separate payment rows, paise and leading zeros. The phone uses the existing filing packet and reviewed posted INR debits. Credits, evidence excerpts and unrelated payments stay outside the draft. Unavailable references remain blank. The live filler uses an allowlist of field and navigation names. It pauses for additional account details, uploads, financial subcategories, custom widgets or required information that the saved case cannot supply. A live portal may save intermediate steps.

## Laptop setup

1. Install the pinned browser dependency and Chromium from the repository root.

   ```powershell
   npm ci --prefix brain
   Push-Location brain
   npx playwright-core install chromium
   Pop-Location
   ```

2. Configure the laptop and app server with the existing `TURANT_BRAIN_SECRET` of at least 24 characters. The brain also expects the existing `NINEROUTER_API_KEY` at startup. Portal filling, images and authentication inputs use the deterministic browser engine. Point the app server's `TURANT_BRAIN_URL` at this brain. Use HTTPS when the phone is outside loopback and a trusted laptop with an interactive desktop. Its operator can see the portal window.
3. For this worktree run `node brain/server.mjs` with `BRAIN_PORT=8811`. In a second terminal in `prototype/`, run `npx vite --host 127.0.0.1 --port 5411 --strictPort` with `TURANT_BRAIN_URL=http://127.0.0.1:8811` and the matching secret. Local development and preview include the same-site proxy. For a deliberate live session set `TURANT_PORTAL_LIVE=1` in the brain process and choose the national portal in the card. The `--demo` brain disables live mode. A physical phone needs the trusted HTTPS app origin for the saved-case revision lock and its protected connection to this laptop. This branch adds one serverless function, bringing this worktree to ten.
4. Keep the laptop available through preview and manual submission. The brain serves one run at a time. Closing the session or reaching its 20-minute lifetime discards the browser context and images. A phone refresh can reattach using a capability in that tab's session storage. The saved case retains timestamped activity and any acknowledgement the person confirmed. The model's mission context receives only the mode and recent phase.

## Verification

| Gate | Result |
| --- | --- |
| `node --test brain/` | 76 passed, including the Chromium, voice-tool and session isolation checks. |
| `npx tsc --noEmit -p .` in `prototype/` | Exit 0. |
| `npx vitest run --testTimeout 30000 --maxWorkers 1 --minWorkers 1` in `prototype/` | 485 passed across 39 files. |
| Phone integration | Real proxy rejected a missing Origin with 403. The brain rejected an unkeyed request with 401. The authorized simulator session ran through both layers. |

The public-site smoke run opened the actual terms dialog at `https://cybercrime.gov.in/home` and captured a JPEG. It stopped before acceptance. A separate read-only visit inspected the public login controls. No live number, OTP request, captcha answer or complaint was sent.

The local Chromium fixture rendered two synthetic payments of ₹500.25 and ₹34.00, retained references `000000000041` and `000000000042`, and stopped at preview. Missing required data, conflicting values and an unexpected register control each paused the engine. An independent static receipt fixture yielded `00123456789`. Login and authenticated form fixtures were exercised separately so the automated run used neither a phone number nor a solved challenge.

The 390-pixel Chromium phone gate used the real app, same-site proxy and isolated brain. It observed a terms screenshot and timestamped activity, reached the empty runtime phone input, reattached on reload and closed the laptop session. Run it with `python harness/portal-sim/phone_gate.py` after installing the Python Playwright package and its Chromium. Ports 8811 and 5411 must be free.

The engine supports up to 20 disputed INR rows per run and bounds the whole proxy request to 24,000 bytes. English labels, native select controls and separate numeric receipt labels have simulator coverage. An unfamiliar language, date widget, subcategory, embedded upload or receipt format may require the person to continue on the laptop. A saved case can contain facts outside this field map. The final preview is where the person checks them against the complaint.

Physical phones, authenticated v2 form variants, actual SMS delivery and a real acknowledgement remain unverified. The next live check requires a person with their own phone and a genuine complaint, using the laptop for their final decision.

## Integration

The verified implementation commit to integrate is `268cbd7eb09e01b97379a5544b1bedcebd15f4ab` on `agent-portal`, based on round4 `d314fb26`. Merging the branch tip also includes this report. The phone sends `agent: "portal"` to `/api/agent`. Preserve that dispatch to the fixed, secret-checked brain path `/agent/portal` when merging the other agents into the same function. The existing `portal` recipient owns the new step, receipt and history. The standalone single-debit walkthrough can continue to use that recipient.
