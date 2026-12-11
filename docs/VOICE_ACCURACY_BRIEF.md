# Voice agent accuracy and responsiveness brief

Owner: Shubh. Builder: Codex gpt-6.2-astra. Reviewer: Claude Code.
Branch `voice-acc` in worktree `C:\Users\shubh\Projects\bfb-voice`, cut from `round3` (83005bb).
A separate branch `round4` (worktree `bfb-round4`) restyles the UI and adds accounts. Keep your changes to the voice core small and self-contained so they merge cleanly into round4 later: do not restyle screens, do not move files, do not rename `data-testid`s.

## What the owner found testing end to end

1. **It does not keep up with the words.** Speech is cut off or words are dropped or misheard, mostly in Hindi, English and code-mixed Hinglish.
2. **It does not follow what the person actually says.** When asked something different from the expected flow, it falls back to prewritten scripts instead of responding to the request.
3. **It lacks practical testing.** There is no convincing, repeatable proof of how well it works that we can show judges and investors at the finale on Sun 13 Dec.

## Priorities

1. Hindi, English and Hinglish first. Then the other Indian languages the app already supports (Bengali, Telugu, Kannada, Tamil and the rest in `prototype/src/lib/whisper.ts` and `i18n`).
2. Responsiveness: the agent answers the person's real request and only then steers back to the report.
3. A practical test bench and a scorecard.

## Work

### A. Diagnose before changing anything
- Read `harness/README.md`, `harness/JOURNAL.md` and `harness/BACKLOG.md` (the earlier ASR work: large-v3 69.3% clean, blind set 62.8%). Read `prototype/src/lib/{speech,whisper,useListen,extract,brain,call,report}.ts`, `prototype/src/screens/{TalkScreen,ChatScreen,CallScreen}.tsx`, `prototype/api/{chat,call,tts}.ts` and `brain/`.
- Find exactly where words get lost: Web Speech `continuous`/`interimResults` handling, the silence timeouts (`silenceMs` 2500, `initialSilenceMs` 8000), restarts on `onend`, Whisper chunking or VAD, interim-to-final merging, and the language code in use. Write each finding with evidence into `harness/VOICE_DIAGNOSIS.md`.
- Find exactly why off-script requests get scripted replies: hard-coded templates, regex intent matching, the brain's system prompt, fallbacks when `TURANT_BRAIN_URL` is unset or slow, and timeouts. Name the code paths.

### B. Recognition accuracy (Hindi, English, Hinglish first)
- Measure a baseline with the existing harness on the existing corpora (`harness/corpus/`) before you change anything. Report WER/CER and field-level accuracy (amount, date/time, bank, UTR, scam type).
- Then improve: no dropped tails (silence and restart handling), Whisper prompting with domain vocabulary (UPI, UTR, bank names, 1930, "OTP", Hindi numerals), Hindi number-word normalisation (for example "paanch hazaar" -> 5000, "dedh lakh" -> 150000), Devanagari and romanised Hindi handling, code-mixed handling, and choosing the best available model per language. Only use models with licences that allow this use, and record each model's licence.
- Measure again on the same sets and on the blind set. Never tune on the blind set.

### C. Responsiveness of the conversation and call agent
- The agent must handle what the person says: questions ("what is UTR?", "should I call my bank first?", "is this a scam?"), corrections ("no, it was 3 pm"), refusals, topic changes, and requests to repeat or slow down. It answers briefly and truthfully, then returns to collecting the report fields. It never invents facts, numbers or helplines (only 1930 and cybercrime.gov.in are sourced). It never asks for OTP, PIN or passwords.
- If the brain service is unreachable, degrade honestly ("I can't answer that right now, but I can still write your complaint") rather than pretending with a canned script.
- Keep the existing extraction schema, report fields and case store behaviour exactly.

### D. The practical test bench (the deliverable for judges)
- Build `harness/scenarios/`: at least 40 realistic, clearly FICTIONAL scenarios across Hindi, English and Hinglish (plus a few in the other supported languages), each with the expected report fields and several off-script turns.
- Generate audio for them with a local or already-used TTS (the repo's `api/tts.ts` neural voice path or a local engine). Also include the existing human recordings. Label synthetic and human audio separately in every result.
- One command runs everything: `npm run bench` (or a documented script). It outputs `harness/SCORECARD.md` and a JSON file: per language, WER/CER, field accuracy, end-to-end report completion rate, off-script handled rate (judged with a fixed rubric; record the judge model), and median latency. Show before and after for every metric.
- Add regression tests (vitest) for every bug you fix.

### E. The Northeast India dataset (optional, after A to D)
The owner's friend shared https://huggingface.co/datasets/MWirelabs/northeast-india-voices (CC-BY-4.0, gated, 34,500 utterances in Khasi, Garo, Mizo, Nagamese and Kokborok). It contains no Hindi or English, so it does not help with priority 1. If HF access is granted to the logged-in HF account, use a small held-out sample only to evaluate whether any licensed model can transcribe these languages (Nagamese is an Assamese-based creole and is the most likely candidate). Report the results. Do not start long training runs. Credit the dataset (CC-BY) wherever it is used. If access is not granted, say so and skip this part.

## Rules
- English UI only. No Hinglish UI text (speech input in Hinglish is of course supported).
- Never print, log or commit secrets. Keys only via environment variables (`NINEROUTER_API_KEY`, `TURANT_BRAIN_URL`, `TURANT_BRAIN_SECRET`). Never read or print `.env` contents into logs.
- Laptop limits: keep CPU at or below 75%. Prefer the GPU (Intel Arc via OpenVINO, DirectML or WebGPU where it works). Run heavy jobs at BelowNormal priority, one heavy job at a time, with capped worker counts. No unbounded loops.
- Do not deploy, push, touch other worktrees (`bfb-round3`, `bfb-round4`, `build-for-bharat`, `bfb-next-docs`) or the turant-intro repo, kill processes you did not start, or use `taskkill /IM`. Ports 4173, 4180, 4190, 4300, 5191 and 5300 are taken; use 5400 and 4400.
- `npm test` and `npm run build` must pass at the end. All 306 existing tests still pass.
- Commit in small commits ending with `Co-Authored-By: Codex <noreply@openai.com>`.
- Final report: `harness/VOICE_REPORT.md`, with an honest list of what improved, what did not, and what was not verified.
