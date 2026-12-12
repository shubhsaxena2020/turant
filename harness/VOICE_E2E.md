# Turant voice acceptance test

## Reproduce

Run from the repository root. Keep the demo, production proxy and speech server running. Use a separate app and brain for before/after runs so both can use the same GPU service. Set `VITE_LOCAL_BRAIN_URL` for the isolated app and authorize that app's loopback origin on the isolated brain. Load the existing STT credentials into the isolated brain process. Check for `stt: true` in its health response before recording.

```powershell
npm install --prefix harness/.voice-e2e --no-audit --no-fund playwright@1.60.0
node harness/.voice-e2e/node_modules/playwright/cli.js install webkit
python -m pip install edge-tts numpy soundfile
python harness/voice_e2e_audio.py
node harness/e2e_voice.mjs --url http://localhost:4400 --device desktop,pixel --only fraud-01__clean,fraud-03__far
node harness/e2e_voice.mjs --url https://turant-app.vercel.app --device desktop,pixel --only fraud-03__far
node harness/e2e_voice.mjs --url http://localhost:5400 --device webkit --only fraud-01__clean
node harness/e2e_voice.mjs --url http://localhost:5400 --device pixel --only fraud-01__clean --fault stt-stall
python harness/kaggle_stt_bench.py --url http://127.0.0.1:8792 --models local --prepared harness/.voice-e2e/audio/manifest.json --out harness/.voice-e2e/model.json
```

The generator uses eight Google FLEURS human clips, 20 Edge TTS fraud reports, and three diagnostic clips. Clean, −20 dB room reverb, 1.2× tempo, and 5 dB babble are generated for each of the 28 speech clips. To include more human clips, use `--human-per-lang` and regenerate. Run the browser and direct GPU measurements serially. Give the Python and ffmpeg processes BelowNormal priority on Windows.

The browser result JSON includes raw microphone timing, transcript bubble mutations, report fields, audio onset, API errors and console warnings. The acknowledgement counts as first reply audio. `answerAudioMs` measures the separate substantive audio event. Timing is relative to the known end of the WAV's speech after capture starts, with a small uncertainty from the browser's device startup. A negative number means the app returned a transcript before the clip ended. Desktop testing silences the separate barge-in monitor so it cannot consume the beginning of Chrome's fake audio file during the greeting. The actual turn uses Chrome's real microphone capture, recorder and decode path.

For WebKit, the microphone input is a Web Audio stream and the browser's recorder and decoder process it. This covers the browser pipeline on desktop Windows WebKit with an iPhone user agent and viewport. Physical iPhone permissions, native microphone processing, speaker echo, interruptions and backgrounding require a real-device test. The Pixel run uses Pixel 7 emulation in installed Chrome.

Raw audio and results are written into `harness/.voice-e2e/`. The production runner limits each invocation to at most four normal calls. Fault injection is available only on non-production origins. `stt-down` returns HTTP 503, `stt-stall` withholds the response, `brain-down` removes the assistant before startup, `brain-drop` rejects the call after successful STT, and `tunnel-down` removes same-origin API routing while leaving loopback available.

## Findings

- The existing app on port 4400 and production `/api/chat` both reported an available assistant without advertising STT. The port 4400 desktop run reached the browser recognizer and lost the corrected amount from the report card. The production desktop run recovered only the KYC part of the far-mic Hindi report. Production Pixel emulation never produced a transcript in the observation window. These are deployment baselines. The comparisons below use isolated apps with the same running GPU model and STT advertised.
- The recorder started a speculative request during a mid-sentence pause, fetched an in-page Whisper model while GPU STT was healthy, and cut a long story off at 45 seconds. After the fix, the GPU path waits for one finalized recording and splits long audio at low-energy points into requests of at most 25 seconds each. The client processes the whole original recording locally if any chunk fails.
- On a Hindi far-mic report, `accounts` matched a Hindi number word and added 34 to ₹5,000. The parser now preserves ₹5,000. A second sentence beginning with “Actually” also dropped a correction before parsing. Its regression changes the displayed amount from ₹1,000 to ₹1,500 and recovers Google Pay without needing the language model to rewrite it.
- Whisper repeated the prompt's bank and app names on a fast human Hindi clip and the app displayed spurious report fields. The brain now retries a repeated STT tail once without a prompt and discards a second loop. For an ordinary spoken repetition, the original words still go through. The regression verifies that one loop sent to the report becomes zero and that the clean retry gets through.
- Raw transcript facts are now available in the report when the first audio starts, even if repair is late or the call server drops. In the four fixed repair probes, three rewrites became two. The extra unchanged correction still produced the right fields with the deterministic parser. Reply latency varied separately from STT.

| Browser measurement | Before | After |
|---|---:|---:|
| Desktop clean report, end to transcript | 4.85 s | 3.48 s |
| Desktop clean report, end to first acknowledgement audio | 4.86 s | 3.50 s |
| Desktop clean report, end to substantive audio | 10.57 s | 13.11 s |
| 2.1 s thinking pause, STT uploads | 2 | 1 |
| 2.1 s thinking pause, end to transcript | 2.71 s | 3.40 s |
| 88 s report, first transcript relative to speech end | 39.86 s early | 7.31 s after |
| 88 s report, transcript characters and final sentence | 466, missing | 918, present |
| Pixel far-mic Hindi, end to transcript | 2.71 s | 3.53 s |
| Pixel far-mic Hindi, reported amount | ₹5,034 | ₹5,000 |
| Desktop silence, microphone captures before prompt | 3 | 1 |
| Desktop silence, capture start to prompt | 27.28 s | 9.27 s |
| Desktop abrupt room noise, uploads in first 32 s | 4 | 1 |
| Desktop clean, in-page ONNX requests during healthy GPU use | 2 | 0 |
| Pixel forced stall, STT request timeout | 9.00 s | 5.50 s |
| Pixel forced stall, outcome after speech end | 22.90 s, incorrect ₹5,500 in transcript | 20.19 s, retry or type prompt |

The noise clip produced no transcript in either run. It still caused one STT upload after the fix. Latencies are single paired samples, and end-to-end answer timing includes the model and TTS services. Fast cases were rerun on the baseline with the same pitch-preserving WAVs after correcting an initial fixture trim bug.

## GPU model in isolation

Direct calls to port 8792 completed all 112 samples with zero HTTP failures. The service reported the OpenVINO int8 large-v3-turbo model on `GPU`. The table is the baseline with the original prompt. Error rates compare literal words or characters after punctuation cleanup. Spoken numbers written as digits and Romanized Hindi written instead of Devanagari count as differences. Insertions in repeated output can push the word error rate above 100%.

| Condition | Synthetic WER, 20 clips each | Human WER, 8 clips each | Median request, both sets |
|---|---:|---:|---:|
| Clean | 25.4% | 89.2% | 750 ms |
| Far mic | 27.7% | 176.6% | 805 ms |
| 1.2× tempo | 26.3% | 51.5% | 752 ms |
| 5 dB babble | 27.7% | 81.4% | 761 ms |
| Overall | 26.8% | 99.7% | 761 ms |

Overall p90 was 1.30 s. The distance recording condition and domain bias were larger failures than GPU processing time. Isolated direct measurements are recorded in `model.json`, and the paired prompt and language settings in `model-settings.json`.

| Controlled setting comparison | Before | After |
|---|---:|---:|
| Original vocabulary prompt to no prompt, mixed 13-clip set | 37.7% WER | 30.3% WER |
| Original vocabulary prompt to no prompt, 12 fraud clips | 28.6% WER | 29.1% WER |
| Original to shorter vocabulary prompt, 12 fraud clips | 28.6% WER | 27.6% WER |
| Force English to automatic detection, eight Hindi and Hinglish fraud clips | 77.2% WER | 33.3% WER |

The shorter vocabulary prompt is used for follow-up questions. Openings skip the prompt. On the fast human Hindi clip, the shorter prompt produced 91 word edits and a loop. With no prompt it produced 11 edits in 29 reference words. The brain requests automatic language detection for the default English UI and keeps the explicit Hindi hint. These settings are already accepted by the running Python service. The comparison exercised language and `initial_prompt` via the existing API. The decoder, beam count and token limit remain at the running defaults because the test did not sweep them.

## Failure modes and release state

- The final Pixel replay of the fast human Hindi clip produced plain Hindi and zero report fields. The shorter-prompt run on the same clip had produced two false fields, a bank and a payment app.
- The final Pixel far-mic Hindi replay used the English UI and still recorded ₹5,000 and SBI. The transcript arrived 3.99 s after speech. Some words in the story were still misrecognized.
- Forced same-origin tunnel failure selected the loopback GPU and completed the synthetic report with ₹4,500, Axis Bank and PhonePe. Transcript and first reply audio arrived 3.89 s and 3.91 s after speech.
- With the brain unavailable before the call, the guided typed report reached review with ₹4,500, Axis Bank and PhonePe. With the brain dropped after successful STT, the same three fields were available in guided review from the transcript. The call had sent its acknowledgement before the outage.
- With a forced STT 503, the GPU call failed in 86 ms and the browser model tried to load. The cold download timed out and the retry or typing prompt appeared 14.91 s after speech. A forced stall added the 5.5 s remote deadline. Automatic fallback still depends on a usable model download or cache.
- The Windows WebKit build exposed neither `MediaRecorder` nor `AudioContext`, even with an iPhone viewport and stubbed `getUserMedia`. The passing MP4 test exercises the WebKit constructor fallback, blob handoff and 16 kHz resampling with mocked browser decoders. The actual iPhone codec, permissions and audio routing remain unverified.
- Applying these changes requires updating the brain on port 8791 with its existing speech credentials, rebuilding the local app and deploying the updated hosted app. Confirm that the two app routes advertise `stt: true` afterward. Port 8792 can stay running. The protected services and deployment were left in place.

`node --test brain/` passed 67 tests. TypeScript passed. The full Vitest rerun passed all 418 tests with a 30-second timeout after the known account test hit the default five-second limit.
