# Turant voice latency, 13 December 2026

Baseline revision `4154413b`. All new calls used isolated loopback apps and brains, the existing GPU on port 8792, and the existing router on port 20128. The hosted-stage timings below come from previously saved traces.

## Paired microphone results

Lossless compression was the only application change retained. The desktop Chrome panel used five fraud clips covering clean, far, fast and babble recordings, one fast Hindi FLEURS clip and one far English FLEURS clip. Six of seven baseline turns and five of seven candidate turns produced a transcript after speech end. The table pairs the five complete on both builds. Times are milliseconds from the WAV's known speech end unless a row names a different starting point.

| Measure | Before median | After median | Before worst | After worst |
|---|---:|---:|---:|---:|
| Visible transcript, five complete pairs | 5,500 | **5,083** | 6,619 | **6,031** |
| STT HTTP request, same five pairs | 2,925 | 2,336 | 3,834 | 3,377 |
| Upload bytes, same five pairs | 326,444 | 192,977 | 393,644 | 261,923 |
| First audio after “Okay”, same five pairs | 14,365 | 13,650 | 15,949 | 15,303 |
| First correct, substantive sentence, three scorable pairs | **14,366** | **15,349** | **16,665** | **15,770** |

For the last row, the first useful audio was a correct amount read-back or reporting instruction on report 01 (14,366 → 9,679 ms), an explanation of the QR scam on report 06 (16,665 → 15,349 ms), and the topical pH explanation on the Hindi clip (14,074 → 15,770 ms). Standalone sympathy and generic acknowledgements did not qualify. Report 03's baseline reply consisted solely of “SBI”. Report 09 misstated the corrected payment app. Those two pairs supply no reliable comparison of correct substantive answers. **The measurements establish a transcript improvement on the emulated link. A median substantive-answer improvement remains unverified.**

On the five complete browser pairs, the final cards matched the same four amounts, four banks, one of two payment apps, and both labeled scam types on each build. The human clip produced no report fields. These are single paired runs with live model and TTS variability.

### Failed turns and limits

- The baseline heard the full 2.1-second thinking-pause correction in report 05 and displayed ₹1,500 and Google Pay. The first candidate observation lost its microphone instrumentation. On replay, the endpoint closed during the pause, 2,266 ms before the known speech end, and the GPU received only the first clause about ₹1,000. Compression starts after recording closes. The end-to-end correction check therefore **failed** regardless of the successful complete-WAV check.
- The English far FLEURS turn also closed too early, 3,313 ms before speech end on baseline and 3,507 ms early with compression. Neither early result is credited as a fast transcript. A longer wait for short, faint openings was tried in an isolated copy. Its run reported `ERR_NETWORK_IO_SUSPENDED` and provided no usable confirmation, so that change was discarded.
- The unthrottled baseline captured the 88.4-second story in four STT chunks and included the final ICICI/Paytm sentence. Its transcript arrived 6,579 ms after speech end and its answer audio at 17,929 ms. The tuned real-microphone long-story replay remains unverified. The retained change uses the existing endpoint, chunk boundaries and local WAV path.
- A guarded opening sentence and a shorter model opening prompt were prototyped. The existing pipeline already streams sentences into TTS. The candidate lacked a completed paired playback result before the time box and was reverted. A shorter general silence threshold was rejected given the observed cutoffs. No model was trained or restarted.
- The machine's network suspension interrupted measurement and the wall-clock run exceeded the requested window. The separate Pixel baseline produced 15 rows, only three with positive transcript timing, and has no after pair. It supplies no speed or accuracy claim. Physical phones and hosted-route gains remain unverified.
- A corpus attempt timed out and resumed at the affected pair. Host CPU exceeded 75% during sampling, with a recorded peak of 86.2%. Subsequent launches used a CPU headroom check. Browser and GPU measurements ran serially, using existing audio fixtures. The isolated services and monitor were stopped by PID.

The raw measurements are local in [the run directory](.voice-e2e/tune-dec13/). The paired browser files are `site-before.json` and `site-pack.json`, with `pack-retry.json` preserving the failed correction. The complete post-recorder comparison is `corpus.json`.

On the retained tree, `node --test brain/` passed 68 tests, the prototype TypeScript check exited zero, and Vitest passed all 419 tests with a 30-second timeout and a single worker. Whisper prompting remains off by default and the Urdu-script Hindi re-read remains active.

## Where the time went

The four calls in the saved `live-b4.json` took a median 6,926 ms from speech end to the first transcript.

| Stage, ms | Median | Worst |
|---|---:|---:|
| Speech end to recorder endpoint decision | 2,607 | 2,670 |
| Decision to STT fetch start, including recorder stop, decode, resample and WAV creation | 84 | 114 |
| Browser STT fetch, including the brain's model call | 4,126 | 4,675 |
| Brain-reported STT time within that fetch | 1,673 | 1,951 |
| Fetch time outside the reported model call | 2,466 | 3,266 |
| Fetch return to visible transcript | 103 | 115 |
| Start of assistant turn to first sentence text | 5,738 | 8,172 |

Each column summarizes individual stage durations. The residual includes both directions of the browser, site proxy and tunnel path. The traces cannot distinguish the cost of each hop. The brain timer includes the local STT HTTP call and any Hindi re-read. The speech server already compiles the model at startup.

## Audio transport and field accuracy

The site now advertises the brain's gzip capability in its health response. Supporting browsers compress the final 16 kHz WAV, and the site forwards that body through the tunnel. The brain decompresses it before passing the original samples to Whisper. The loopback route, older brains and browsers without compression use ordinary WAVs. The existing 3 MB limit applies to both representations. An isolated HTTP check returned 400 for damaged gzip and for an oversized decompressed body, and 413 for an oversized upload.

Across 80 fraud recordings and 32 human FLEURS recordings, the browser sent **41,656,648 bytes before and 23,664,499 after**, a 43.2% reduction. All 112 paired uncompressed SHA-256 digests, returned transcripts and four-field extraction results matched. Each HTTP response in the completed sweep was 200. This comparison covers the post-recorder path through the real site and GPU, up to the first report card before optional model repair.

| Prepared-WAV check | Before | After |
|---|---:|---:|
| Amount, exact numeric value | 61/64 | 61/64 |
| Bank, including standard bank-name aliases | 63/64 | 63/64 |
| Payment app | 26/32 | 26/32 |
| Explicit KYC or QR scam type, reports 02, 03 and 06 | 12/12 | 12/12 |
| No scam type invented on nine reports with no stated mechanism | 36/36 | 36/36 |
| Explicitly corrected value, reports 01, 05, 09, 12 and 18 | 19/20 | 19/20 |
| Human recordings with all four report fields empty | 32/32 | 32/32 |
| Literal word error rate, synthetic / English FLEURS / Hindi FLEURS | 28.0% / 39.5% / 38.6% | 28.0% / 39.5% / 38.6% |

The generator supplies amount, bank and app labels where applicable. For scam type, the positive labels above come from the reference stories. Reports 01, 04, 05, 10, 11, 12, 14, 18 and 20 supply the negative examples. All 112 scam-type outputs were also compared for equality. Report 09 in babble still produced Paytm after the speaker corrected it to PhonePe. On all four versions of report 13 the existing parser labeled an OTP as shared when the speaker said a caller had requested it. Word error rates use punctuation-normalized words and count spoken numbers written as digits as differences.

## Reproduction

Use the same WAVs in `harness/.voice-e2e/audio/manifest.json` on both revisions. Give each isolated app its own port and Vite cache. Set `BRAIN_PORT`, `BRAIN_ALLOWED_ORIGINS`, `NINEROUTER_URL=http://127.0.0.1:20128/v1` and `TURANT_STT_URL=http://127.0.0.1:8792` in the isolated brain process. Start it with Node's `--env-file` for the two existing private env files. Check for `ok: true` and `stt: true` in the brain's health response.

The site harness serves the real chat-health, STT and streamed-call handlers. It sets `VITE_LOCAL_BRAIN_URL` and the server-side brain URL to the supplied isolated port. Replace `<baseline>/prototype` with the path to a checkout of the baseline app with its dependencies installed.

```powershell
node "--env-file=$env:USERPROFILE/.turant-brain.env" harness/voice_tune_site.mjs <baseline>/prototype 5500 9791
node "--env-file=$env:USERPROFILE/.turant-brain.env" harness/voice_tune_site.mjs prototype 5502 9793
```

Start each app in a separate shell. Run the following measurements one at a time from the repository root. Repeat the browser command with the other app URL and a different output path.

```powershell
node harness/e2e_voice.mjs --url http://localhost:5500 --device desktop --only fraud-01__clean,fraud-05__clean,fraud-03__far,fraud-06__fast,fraud-09__babble5 --stt-upload-kbps 1600 --observe-audio-ms 5500 --wait-for-cpu --out harness/.voice-e2e/before-timing.json
node harness/voice_tune_corpus.mjs http://localhost:5500 http://localhost:5502 harness/.voice-e2e/audio/manifest.json harness/.voice-e2e/paired-fields.json
```

The 1,600 kbit/s limit applies only to the STT upload in Chromium. The browser still captures the fixture in real time through its microphone, records it with MediaRecorder, renders the transcript and plays the response. The corpus replay instead starts at the app's post-recorder entry point. It decodes each prepared WAV, calls the real GPU through each site, checks the decoded upload digest, and extracts fields using the app's normal report code. It uses the default English (India) speech setting with automatic English/Hindi detection. Each row records both outputs and upload sizes. Reusing an output file resumes the same ordered corpus and app pair.
