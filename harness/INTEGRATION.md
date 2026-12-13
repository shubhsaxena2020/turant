# Lane I integration

Merge the local `integrate` tip into `round4` to include this report. The verified implementation commit is `5296109e9a66e63fe11023536d25292ee9b38250`. Starting at `f514e2d3`, Lane I merged `agent-comms` at `774e2dfd` in `e0cc0b42`, then `agent-portal` at `b7f9fe35` in `0b773009`. The base already contained money-trail.

## Conflict resolutions

| Files | Integrated behavior |
| --- | --- |
| `prototype/api/agent.ts`, `agent.test.ts`, `prototype/server/dev.mjs` | One same-origin JSON POST handler serves all three clients. The local preview and development middleware also pass through the communications OAuth GET callback. Only communications uses its host-only, HTTP-only session cookie. Production requires HTTPS. NDJSON responses stream with buffering disabled. The upstream path is fixed and redirects are disabled. |
| `brain/server.mjs`, `brain/agent.mjs`, `brain/trail.mjs`, `brain/comms/http.mjs`, `brain/portalAgent.mjs` | The auto-merged communications route shadowed trail. A single authenticated `POST /agent` now reads a bounded body once and dispatches it. The portal client retains its `agent: "portal"` selector through the proxy. The dispatcher consumes that selector before passing the request to the existing capability-checked portal service. This distinguishes portal `status` and `stop` from their communications counterparts. The portal phone gate checks the shared route. |
| Size, time and consent checks | The proxy and brain cap the shared reader at 64,000 bytes and enforce action-specific limits before execution. Trail accepts 2,048 bytes, portal 24,000, and communications 64,000. Portal keeps its eight-second upstream deadline, the others 30 seconds. Each service retains its rate limits. A public trail lookup needs explicit consent. Sending a letter or placing a call needs the exact reviewed action. The portal accepts a person's OTP and captcha answer and hands final submission back to them. |
| `brain/actions.mjs`, `brain/brain.mjs`, `brain/call.mjs` | Chat and streamed voice expose `money_trail`, `communications_status` and the portal lane's `propose_action` intent `portal_autopilot`. The shared mission context admits a known routing handle, bounded communications activity, and portal mode and phase. Portal credentials stay in the card. |
| `MissionController.tsx`, `MissionPanel.tsx`, `useActionCards.tsx`, `actionProposals.ts` | The saved mission has one trail card, one Communications entry and one Portal autopilot entry on the existing portal recipient. Communications retains its activity feed and call handover. The portal opens from its own review action. The communications gate compares the outbox letter inside its own region, since the combined page also contains a police letter. |
| `case.ts`, `mission.ts`, `missionCommands.ts`, `missionProjection.ts` | Existing revisioned cases can carry trail findings, optional communications history, and optional portal activity. The portal recipient retains acknowledgement provenance. All three projections use the same confirmed case. |

## Verification on the integrated build

| Check | Observed result |
| --- | --- |
| Brain | `node --test brain/` passed 92/92 with zero skips. The Chromium fixture verified two distinct payments, paused on an unexpected submit control and stopped at the disabled final action. |
| Frontend and proxy | The project TypeScript check and a separate strict check of `api/agent.ts` passed. Single-worker Vitest passed 515/515 across 42 files, including 22 shared proxy cases. Three production builds passed. The first two targeted ports 8812 and 8813 for the browser gates. The final build ran with the gate-specific URL removed. Vite reported its existing large-chunk warning. |
| Serverless budget | 10 non-test files recursively under `prototype/api`, against a limit of 12. All three agents share one function. |
| Trail browser gate | At 390 × 844, consent triggered one initial lookup yielding one synthetic public mention. The debit's receipt identified HDFC as beneficiary bank and PhonePe through Yes Bank as the payment route. The bank and police drafts reflected the findings. A second approved lookup retrieved the live registry date for the reserved example domain. The date survived reload and the expanded letter fit the screen. |
| Communications browser gate | At 390 × 844, cancellation left the outbox empty and confirmation sent the exact reviewed text to the local outbox. The open letter fit the screen. The simulated reply and IVR outcome persisted across reload. The case summary appeared at handover, and correcting a reference in another tab invalidated a pending version-one call review. |
| Media gate | Signed loopback WebSockets and a mock carrier exercised two menu choices, hold, human detection, bridge and termination. Both runs selected digits 1 and 3 and reached all eight expected phases. The first used fixture transcripts. The second transcribed the synthetic audio in a private OpenVINO Whisper process. |
| Portal phone gate | At 390 × 844, the saved case displayed one trail card, one Communications entry and one Portal autopilot entry. The proxy returned 403 for missing Origin and the brain returned 401 for a missing secret. Rehearsal showed the terms screenshot, accepted the tester's terms tap, waited at an empty mobile-number field, reattached after reload and closed. Horizontal fit passed. |
| Public portal smoke | The first check opened the real filing dialog but failed its title check. The public page used a plain span with whitespace around the title. The matcher now accepts surrounding whitespace, and the simulator reproduces that markup. The repeat check recognized the terms and captured a JPEG. A read-only visit to the public login page verified the mobile, OTP and captcha controls. |
| Existing voice flow | This branch has no `harness/fastpath_gate.py`. A separate run of `prototype/api/voice-agent.test.ts` passed 1/1, checking chat and streamed speech with a fixture model. |

Heavy checks ran below normal priority, on one logical CPU, with a host CPU check before each step. Whole-host CPU exceeded 70% during setup, and heavy launches waited for a lower sample. Browser gates ran sequentially. The production-browser gates used fresh local sessions on the assigned loopback ports.

## Unverified in this run

Live Gmail consent, bank delivery, real carrier routing and physical phone handover still require provisioned accounts and a participating person. The public portal smoke stopped before acceptance. Authenticated government forms, live SMS delivery, personal captcha entry, actual submission and a real acknowledgement remain unverified. Mobile coverage used Chromium emulation. Physical iOS and Android devices, a live voice model and production hosting were outside this local run.

## Production configuration

| Location or feature | Environment variable names | Effect when absent |
| --- | --- | --- |
| App proxy and brain | `TURANT_BRAIN_URL` on the app server, `TURANT_BRAIN_SECRET` on both | The proxy needs the brain URL and matching secret of at least 24 characters. Without them the remote agents are unavailable. The local case and saved findings remain accessible. |
| Brain startup and voice | `NINEROUTER_API_KEY`, optional `NINEROUTER_URL`, `BRAIN_MODEL`, `BRAIN_PORT`, `BRAIN_ALLOWED_ORIGINS` | The brain requires the API key to start. The other variables override existing defaults. |
| Public trail checks | Optional `FIRECRAWL_API_KEY`, `JINA_API_KEY` | Local checks, registry lookup and keyless search work independently of those fallback credentials. Live registry and search requests need outbound connectivity. |
| Gmail | `COMMS_GOOGLE_CLIENT_ID`, `COMMS_GOOGLE_CLIENT_SECRET`, `COMMS_GOOGLE_REDIRECT_URI` | Gmail stays unavailable without its OAuth configuration. The local outbox works. |
| Live calls | `TWILIO_ACCOUNT_SID`, `TWILIO_AUTH_TOKEN`, `TWILIO_FROM`, `COMMS_PHONE_PAIRINGS`, `COMMS_MEDIA_ORIGIN`, `COMMS_ASR_URL`, `COMMS_ASR_KEY`, optional `COMMS_VOICE_API_ORIGIN` | Live telephony requires a configured provider, paired phone, signed media ingress and working recognizer. The local IVR works independently. |
| Communications safety | `COMMS_DEMO_MODE` | Own-contact restrictions apply by default. A brain launched in demo mode enforces those restrictions even when configured otherwise. |
| Live portal | `TURANT_PORTAL_LIVE` | The national portal is disabled by default. Rehearsal uses the local simulator. Both modes require the pinned brain Playwright dependency and its Chromium. |

Provider provisioning, OAuth redirect registration, phone enrollment and portal browser setup are documented in [Communications](AGENT_COMMS.md) and [Portal autopilot](AGENT_PORTAL.md). The trail data sources and their coverage are documented in [Money-trail investigator](AGENT_TRAIL.md).
