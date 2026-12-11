# Voice 2 brief: hearing quiet speech, numbers, a smooth voice and a voice switcher (overnight, 12 Dec)

Builder: Codex gpt-6.2-astra. Worktree `C:\Users\shubh\Projects\bfb-voice2`, branch `voice2` (cut from `voice-acc` 6f9ed8e, where you already did voice phase 1: read `docs/VOICE_ACCURACY_BRIEF.md`, `harness/VOICE_DIAGNOSIS.md`, `harness/VOICE_REPORT.md` first).
**Hard deadline: everything committed by 04:35 IST.** Check the clock (`date`) often. Commit after every working step. At 04:35 stop, commit, and write your notes.

## What the owner found (live test on a laptop)
1. "When I say 'ten thousand', it hears 'lengthy'."
2. "I had to speak very clearly and hold the mic right at my mouth, otherwise it doesn't record or gets it wrong." He wants it to work when whispering, a little far from the mic, or on a noisy train.
3. "The voice is very bad, breaky, slow and unresponsive." He wants the smoothest, most human female voice in every language, plus a switcher (female, male, other voices).

Hosted speech APIs (Vercel AI Gateway) are NOT available (no card). Work with what we have: browser Web Speech, in-page Whisper (transformers.js), and Microsoft Edge neural voices through `api/tts.ts` (msedge-tts). No other keys.

## Work, in this order

### 1. Mic sensitivity
- `getUserMedia` with `autoGainControl`, `noiseSuppression`, `echoCancellation` on, mono. Add client-side gain normalisation before audio goes to Whisper.
- Adaptive VAD: measure the noise floor in the first few hundred ms and set the speech threshold relative to it, so quiet or distant speech counts as speech. Longer grace after speech; never cut the user off mid-number.
- A live input-level meter on the listening UI, with a "speak a little louder or closer" hint only when the level really is too low for a while. Put it in a new component file; keep edits to existing screens minimal (another branch is restyling every screen and we merge afterwards).
- Test: synthetic quiet (-20 dB, -30 dB) and noisy (train/street noise mixed at 5 and 10 dB SNR) versions of the existing bench audio. Report before/after detection and WER.

### 2. Numbers and domain words
- Normalise spoken amounts in English, Hindi and Hinglish to digits before extraction: "ten thousand", "10 thousand", "das hazaar", "दस हज़ार", "dedh lakh", "ek lakh bees hazaar", "5k", "fifty five hundred", "rupees two thousand five hundred". Unit-test every form.
- Context-aware recovery: when the assistant just asked for an amount and the text is a near-miss ("lengthy", "tan thousand", "then thousand", "ten tousand"), recover the most likely amount, mark it as a guess, and always show it for confirmation. Never silently invent an amount.
- Whisper / Web Speech hints: domain vocabulary (UPI, UTR, 1930, bank names, rupee, lakh, hazaar) wherever the engine accepts a prompt or grammar.

### 3. A smooth, human voice, and a voice switcher
- Find out why the current voice is breaky and slow (measure: time to first audio, gaps between sentences, per-request latency of `api/tts.ts`). Likely causes: one request per sentence started only after the previous one finished, no prefetch, MP3 decode gaps.
- Fix: synthesise the next sentence while the current one plays (pipeline 2 ahead), play through one Web Audio graph with tiny crossfades so there are no gaps, start on the first chunk, cache repeated lines (greetings, "okay", "one moment") in memory and as pre-rendered files where possible. Keep barge-in (the user can interrupt). Use natural prosody settings (slightly slower rate, no robotic pitch). Target: first audio under 600 ms after reply text locally, no audible gaps.
- Voice switcher: list the Edge neural voices actually available for each app language (check with msedge-tts; Indian locales such as `en-IN`, `hi-IN`, `bn-IN`, `ta-IN`, `te-IN`, `kn-IN`, `ml-IN`, `mr-IN`, `gu-IN`, `ur-IN` etc.), with female and male options and a clear default: the warmest female voice per language. Settings UI (a new component) reachable from the call screen and the profile page, with a "Play sample" button. Persist the choice (localStorage, and the profile's settings if a field exists). The server only accepts voice names from an allowlist.
- `harness/voices/index.html`: a local page with the same 3 sample lines per language per voice so the owner can pick by ear. Generate the samples with a script (audio files gitignored if large).
- Be honest in notes: this is choosing and tuning existing voices. Training or cloning a new voice is not possible before the finale.

### 4. Only if time remains: dataset check
Seeded small subsets (for example 100 utterances) of a properly licensed Hindi and Indian-English test set you can access (FLEURS `hi_in`/`en_us`, Svarah, Kathbath), run in-page Whisper with and without the changes, report WER. Audio gitignored. Record licence and seed.

## Rules
English UI only. Never print, log or commit secrets or `.env` contents. CPU at or below 75%, heavy jobs at BelowNormal priority, one at a time, no unbounded loops. Do not deploy, push, touch other worktrees or the intro repo, kill processes you did not start, or use `taskkill /IM`. Ports 4173, 4180, 4190, 4300, 4400, 5191, 5300, 5400 are taken; use 4500/5500. `npm test` and `npm run build` must pass in `prototype/`. Commit in small commits ending with `Co-Authored-By: Codex <noreply@openai.com>`. Final notes: `harness/VOICE2_NOTES.md` (measured before/after numbers, what is unverified).
