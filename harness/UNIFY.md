# Lane U · Single-debit recovery

The final implementation commit on `unify` is `b1a50aa00daa538ab1e6eaf5bd71efb8d57c9140`, based on `84d9e3c3`. The verification commit adds this report and the eight screenshots. To resolve its full hash, run `git log -1 --format=%H -- harness/UNIFY.md`.

## What changed

- **Block now and 1930** remain the first actions. The 1930 script appears above the money-trail card. The initial save retains the UPI ID and the suspicious host. Public lookups require a tap on the displayed identifiers. Saving a reporting acknowledgement preserves the receipt-bank lead for both letters.
- **Portal autopilot** is the primary action at the portal step. The person reviews the destination and case details before starting. **Fill it myself** opens the existing field guide, which resumes at its saved field.
- **Email this letter** opens the outbox review. **Call my bank for me** opens the IVR review. Both use the existing Communications agent beside the document actions. Sending and calling each require their own confirmation.
- **Speech** opens the same reviews. Chat and streamed calls can return a money-trail review card from the brain tool. The browser also handles the three requests locally and reconstructs trail findings for older saved cases.

## Phone journey

Chromium ran at 390 × 844. The local app and brain used ports 5414 and 8814. The phone and laptop simulator used separate contexts in one browser during the portal checks.

| Step | Observed result |
| --- | --- |
| Minimal intake | Typing “₹15,000 debited from my ICICI account” exposed the ICICI block line and **Dial 1930** immediately. **Blocked** required confirmation. From the saved case, the microphone transcript fixture delivered “fill the portal for me”, “email my bank” and “where did my money go”. Each opened its review. The only agent requests were communications status and activity reads. |
| Money trail | A second synthetic ICICI case supplied a time, a labelled UTR, `fixture@ybl` and a link. One consent displayed the UPI ID and host, then issued one lookup. Both letters identified PhonePe and Yes Bank as the payment route and kept the receiving account bank unverified. Public search and registry responses were isolated fixtures. |
| Portal | The primary action opened the real local simulator through the site proxy and brain. Accepting its terms reached an empty mobile-number field. The post-login check used a fresh simulator form and the exact reviewed payload captured from that start request. The production filler verified the incident and payment fields and reached preview with ICICI Bank, ₹15,000 and UTR `000000000042`. Final submission was disabled. |
| Bank letter | Both agent actions appeared next to the document controls. The phone action selected the local IVR. The email action selected the local outbox. The bank draft, exact-action review and delivered outbox text matched. The sole recipient was `case-owner@example.invalid`. |

The app fit the phone width at each captured step, including the open outbox letter. [Block now](unify-shots/01-block.png) · [Call 1930](unify-shots/02-call-1930.png) · [Trail consent](unify-shots/03-trail-consent.png) · [Portal choices](unify-shots/04-portal.png) · [Empty login gate](unify-shots/05-portal-login.png) · [Post-login fixture preview](unify-shots/06-portal-preview-fixture.png) · [Bank actions](unify-shots/07-bank-actions.png) · [Delivered letter](unify-shots/08-outbox.png)

## Verification

| Check | Result |
| --- | --- |
| `node --test brain/` | 92/92 passed, zero skipped. Chat and streamed call tests assert that the saved routing handle produces a money-trail review proposal. |
| `npx tsc --noEmit -p .` | Passed in `prototype/`. |
| `npx vitest run --testTimeout 30000 --maxWorkers 1 --minWorkers 1` | 537/537 passed across 45 files. Five new component tests exercise the single-debit panel, controller, spoken requests, brain proposals and older saved cases. The acknowledgement test also verifies that a receipt-bank finding survives into the letter. |
| `npm run build` | Passed with the isolated brain URL for the browser gates and again with the override removed. Vite reported its existing large-chunk warning. |
| `fastpath_gate.py` | 4/4 journeys passed on desktop and Pixel emulation, each with connected-entry and cached-offline cases. Each completed the 13-field manual guide and restored the acknowledgements on reload. The desktop checks also captured a blocked-popup handoff and a later SMS proof update. |
| `portal-sim/phone_gate.py` | The 390-pixel phone displayed one entry per agent, a terms screenshot, an empty runtime phone field, saved activity, reconnection after reload and a clean session close. The brain rejected a missing secret with HTTP 401 and the proxy rejected a missing Origin with HTTP 403. |
| `comms_gate.py` | Cancellation left the outbox empty. Sending preserved the exact reviewed letter. The simulated reply and IVR outcome survived reload. The handover showed the case summary, and a second-tab correction invalidated the earlier call review. |
| `trail_gate.py` | Initial consent produced one lookup and one synthetic public mention. A second consent added fixture registry data for the host. Reload preserved the findings. The bank draft showed the HDFC receipt evidence and the police letter included the Dwarka station. |
| `comms_media_gate.mjs` | 2/2 runs passed over signed loopback WebSockets and a mock carrier. Fixture transcripts and private offline Whisper each selected 1 then 3 and completed all eight phases through call termination. |

Temporary gate adapters mapped the original lane ports to 8814 and 5414. An early fast-path run timed out on a microphone tap, and the first portal phone run timed out loading the local development server. The fast-path retry kept its original interaction timeouts. The portal retry allowed longer initial navigation. Both passed. The trail gate used a fixed RDAP response for its reserved-domain check. The public government-site smoke was outside the simulator-only scope.

Heavy work ran at BelowNormal priority. Browser checks ran sequentially, with one or two logical processors available to the test processes. Launches waited for lower host load. A whole-host CPU sample reached 91.7% during a fast-path gate, above the 75% target.

## Coverage limits

The non-interactive portal check has two parts. A continuous login-to-preview session requires a person to supply their phone number, OTP and captcha answer. The preview screenshot comes from the independent post-login fixture. Physical phones, live speech recognition for the three new requests, the government portal, Gmail delivery and carrier calls were outside this simulator run. All commits are local.
