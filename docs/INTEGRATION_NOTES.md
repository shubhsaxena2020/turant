# Integration on merge-trial

## Voice

Round4's history router, account pages, persistent head and report layout remain the entry points. The authenticated `/profile` page and the call sheet share the per-language voice selector. The old in-report Profile stage was omitted. The microphone meter feeds the existing animated controls. Guided prompts, chat, the sentence queue and voice samples respect the account's voice preference.

The local Vite server serves the same allowlisted TTS handler as the hosted app, including streamed audio for new sentences. Node 24's directory test entry point was brought forward from the brain branch.

The voice merge passed TypeScript, the production build, 367 Vitest tests and 47 Node tests. Chromium passed the welcome, sign-in, report, call and profile journeys at 390×844 and 1440×900 with zero console or page errors. The smoke used disposable local accounts, a site availability fixture and real voice samples. The preview also synthesized a new sentence. The voice harness checked the low-input hint, amount rejection and acceptance, call settings and all 63 gallery clips.

A follow-up from `voice2` added playback of the first decoded audio packet and extended the confirmation harness to chat and calls. The same gates passed with 369 Vitest tests, 47 Node tests and zero browser errors at both sizes.

## Brain and actions

The report tries the site API, then the loopback brain, then guided reporting. Chat and calls share the resolver and eight confirm-to-run action cards. A direct affirmation of a local amount read-back still records that amount. Model proposals wait for a tap. Confirmed fields appear in the guided flow and case list even when the draft has no story transcript. Saving uses the existing versioned case store.

The status chip and cards use the shell's theme variables. The loopback routes preserve the origin allowlist and private-network preflight. The legacy proxy retains its secret check. The contact guard recognizes quoted currency amounts while retaining round4's phone-number and portal checks. For a local demo, run `npm run demo` in `prototype` and choose **Report a fraud now**. When using the in-memory account store, the launcher supplies a temporary signing key if needed.

The brain merge passed TypeScript, the build, 397 Vitest tests and 53 Node tests. The two Chromium viewports showed zero console or page errors. Browser fixtures exercised site preference, local fallback, offline guidance, field confirmation, reopening a draft, saving a versioned case and preparing a portal draft. Separately, Chromium received a real 9Router chat answer and streamed call reply through an isolated loopback brain. All test previews were stopped by PID.
