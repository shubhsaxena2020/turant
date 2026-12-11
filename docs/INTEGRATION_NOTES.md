# Integration on merge-trial

Round4's history router, accounts, case store and persistent 3D head own the app shell. The authenticated `/profile` page and call screen share voice settings. The old in-report profile stage was dropped. The selector previews ten catalog languages, while the seven account speech languages keep their existing behavior. Prompts, playback, previews and the call greeting respect the account's voice preference. Vite serves the same TTS handler as the hosted app.

Chat and calls try the site API, then the loopback brain, then guided reporting. The local routes enforce the origin allowlist and private-network preflight. Browser and demo searches are keyless. The authenticated site proxy retains round4's optional Firecrawl and Jina providers. All eight model actions require a tap on a themed card. A spoken confirmation can still accept a local amount guess. Confirmed fields survive reopening a draft and saving a versioned case.

## Verification

Each commit passed TypeScript, the production build and Chromium smoke tests at 390x844 and 1440x900. Both viewports covered welcome, sign-in and the password toggle, report, call and profile, with zero console or page errors. Test previews were stopped by PID.

| Integration step | Vitest passed | Node brain tests passed |
| --- | ---: | ---: |
| Voice | 367 | 47 |
| Streaming playback follow-up | 369 | 47 |
| Brain and action cards | 397 | 53 |
| Final voice catalog and microphone updates | 398 | 53 |
| Authenticated proxy compatibility | 398 | 54 |

The voice harness exercised synthetic microphone input, interruption during speech, amount confirmation across all three flows, voice persistence and all 63 gallery clips. Browser fixtures exercised resolver order, action confirmation, draft recovery and case saving. A separate Chromium run received a real 9Router chat answer and streamed call reply through an isolated loopback brain.

Run `npm run demo` in `prototype` to start the local demo. The launcher generates a temporary signing key for in-memory accounts if needed.
