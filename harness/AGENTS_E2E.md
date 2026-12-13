# Turant recovery agents

Lane AG exercised the local app at `900376f7`, based on `0cdfcd27` on branch `agents`, on 13 December 2026. The app used port 5444 and the brain used 8844. All cases, recipients, registry records and carrier events in these checks were fixtures.

## What the person sees

After reviewing a debit, open **Agents** in the report or reopen the current case from **Cases**. Each of the four buttons shows its own status. The bank block and 1930 script stay first in single-debit recovery. A version-specific link remains read-only. [390 × 844 phone](agents-shots/agents-phone.png) · [Desktop](agents-shots/agents-desktop.png) · [Main report](agents-shots/agents-main-report.png)

| Agent | Journey and observed result | Evidence |
| --- | --- | --- |
| Money trail | The person approved the displayed UPI ID. One lookup returned a synthetic public mention. A separately approved bare domain produced the fixture registration date. The bank letter distinguished the HDFC receipt evidence from the Yes Bank payment route. The police letter retained the Dwarka station after reload. | [Consent screen](agents-shots/trail-consent.png) · [Saved findings](agents-shots/trail-findings.png) |
| Portal autopilot | The person reviewed the destination and case version before starting the simulator. Accepting terms reached an empty mobile-number field. Reload reopened the same session. Ending it closed the laptop browser. A separate post-login fixture exercised the production filler through preview. | [Phone at login](agents-shots/portal-phone.png) · [Post-login fixture](agents-shots/portal-preview-fixture.png) |
| Email my bank | The local outbox displayed the recipient and full letter. Cancelling left the outbox empty. A fresh confirmation stored the exact reviewed text for `case-owner@example.invalid`. The simulated reply and reference SIM-0042 survived reload. | [Exact email review](agents-shots/email-review.png) |
| Call my bank | The call had its own IVR destination, case summary and confirmation. The mock carrier selected options 1 and 3, waited on hold, connected the simulated person and ended the call. A second-tab correction invalidated the old call review. | [Call review](agents-shots/call-review.png) |

The reviewed agent can reopen after reload. Its link stores only the case and agent identifiers. Reloading a communications review requires a fresh exact-action confirmation. A second call awaiting confirmation shows **Needs review** even if an earlier call ended. The portal's tab-scoped capability reconnects to the existing session. OTPs, captcha answers and screenshots stay out of the saved activity record. [Completed outbox and IVR activity](agents-shots/agents-complete.png)

## Gate results

| Gate | Baseline | Final evidence |
| --- | --- | --- |
| `mission_gate.py` | The first-run language sheet intercepted the first tap. | Passed. The offline case retained two disputed debits, a Hindi correction, bank acknowledgement and corrected UTR. The older saved document opened its portal review. |
| `trail_gate.py` | The language sheet intercepted evidence review. | Passed with separate consents. The authenticated proxy accepted the approved payload, the brain refused a missing secret, and the proxy refused a foreign Origin. |
| `comms_gate.py` | The language sheet intercepted evidence review. | Passed at 390 × 844. It checked one entry per agent, separate confirmations, exact outbox contents, IVR handover, restored activity and stale-review rejection. |
| `comms_media_gate.mjs` | Passed with fixture transcripts. | Passed using fixture speech transcripts and again with a private offline Whisper worker. Both signed loopback media runs selected 1 then 3 and reached all eight phases. |
| `portal-sim/phone_gate.py` | Passed through terms, phone input, reload and session close. | Passed at 390 × 844. The Agents status changed to **Needs you** at the phone step. The same page reopened after reload without a new start request. |
| `fastpath_gate.py` | The language picker blocked the first microphone tap. | Passed four desktop and Pixel journeys with connected entry and cached offline operation. Each completed the 13-field manual guide and restored both acknowledgements. Both connected journeys delivered all four spoken agent requests, returned to Agents from the main report and reopened a saved case. |

## Changes and verification

| Full check | Result |
| --- | --- |
| Brain Node tests with one worker | 100 passed, zero skipped. The post-login simulator filled both fixture transactions and stopped at a disabled final submission control. |
| TypeScript | `npx tsc --noEmit -p .` passed. |
| Prototype Vitest with one worker | 567 passed across 51 files. |
| Vite production build | `npx vite build` passed. Vite reported the existing large-chunk warning. |

- A shared Agents area connects the current report, saved ledger cases and older confirmed documents to the same reviews. The call and email panels select their own providers. Asking about hold or a bank reply reads the matching channel's activity.
- Status comes from the case's saved trail, portal and communications records. It distinguishes an interrupted lookup, a portal waiting for its owner, a completed rehearsal, an outbox delivery and a stopped call. A corrected case requires review of an earlier result.
- Browser gates now use the app's language picker and accept lane ports through `TURANT_GATE_APP_PORT` and `TURANT_GATE_BRAIN_PORT`. The trail gate supplies both search and registry responses locally. The optional media worker initializes the installed recognizer and reads the transcript from its current return type.

The demo smoke check started the brain with `--demo`, the demo model and the Windows user key. The built report loaded through the local preview. Communications returned demo mode, an empty activity list and only simulator providers. The router and speech URLs pointed to disabled endpoints on the lane brain to keep the checks independent of shared services. Account storage was in memory.

An intermediate trail run exposed a registry fixture missing the RDAP domain-object type. The gate now supplies that field. An intermediate desktop run timed out on a microphone tap with GPU acceleration forced off. The browser rerun allowed GPU acceleration and kept the original interaction timeout. Browser gates ran sequentially. The portal phone gate used the client browser and its separate simulated laptop browser for the same session.

For this run, `VITE_LOCAL_BRAIN_URL` and `TURANT_BRAIN_URL` both pointed to `http://127.0.0.1:8844`. The mission and fast-path gates used the built preview on 5444. The trail, communications and portal phone gates each started and stopped their own servers. The standalone media gate used 8844 for its loopback WebSocket. `TURANT_GATE_SHOTS` selected the screenshot directory.

After the final gate, the Windows listener table showed both lane ports free. Independent loopback bind checks succeeded on 5444 and 8844.

## Coverage boundaries

Chromium exercised the phone and desktop UI. Browser speech routing used injected recognition results. The separate IVR media run decoded actual fixture audio with offline Whisper. The phone portal gate stopped at the human login boundary. The independent post-login test used two fictional transactions and verified that final submission was disabled.

Live bank or carrier calls, Gmail delivery, the government portal, physical handsets and real OTP or captcha entry remain unverified.
