# Lane S · first substantive speech

**Nine of twelve Chrome turns reached useful speech within three seconds on the final build.** Across the eleven cases with a useful answer on both builds, median time from visible transcript to useful speech improved from **7.416 s to 0.594 s**. Worst time increased from **11.231 s to 13.431 s**. Baseline and final both matched **17/18** labeled fields. The three misses were the Hindi pH explanation, the two-charge report and the Hindi collect request.

On the original ten-turn panel, nine met the target on each of two candidate runs. On the final run all nine fraud-related turns in that panel reached useful speech within 0.695 s. The nine cases scorable on both builds improved from 7.416 to 0.591 s median and from 10.490 to 6.465 s worst. The final panel matched all 14 labeled fields, the same as baseline. One intervening run matched 13/14.

From the end of the WAV's speech, the same nine pairs improved from 12.265 s to 4.752 s median and from 15.087 s to 14.102 s worst. The tenth case, far-mic Hindi on desktop, produced only tool names on baseline and a useful instruction on the final build. All ten final turns had a median transcript-to-useful-speech time of 590.5 ms.

## Paired microphone results

Times below are milliseconds from the visible transcript to the first useful spoken sentence. The first candidate is `c92ec274`. The final measurement repeats each case after the suspended-clock fix. “First say” is the arrival of the first sentence text at the browser on the first candidate. The last column compares baseline and first-candidate times from requesting the useful sentence's audio to receiving its response headers.

| WAV and device | Baseline useful audio | First candidate useful audio | Final useful audio | First candidate first say | TTS headers before → after |
|---|---:|---:|---:|---:|---:|
| 01 clean, desktop · corrected amount | 6,951 | 566 | 591 | 66 | 214 → 70 |
| 03 far, desktop · KYC call | No useful sentence | 571 | 564 | 64 | — → 42 |
| 06 fast, desktop · QR debit | 10,490 | 679 | 595 | 81 | 1,244 → 69 |
| 13 clean, desktop · caller requesting OTP | 6,880 | 648 | 594 | 130 | 3,085 → 33 |
| 03 far, Pixel · KYC call | 7,940 | 563 | 565 | 120 | 1,044 → 45 |
| 19 fast, Pixel · refund link | 10,199 | 561 | 588 | 50 | 844 → 66 |
| 15 clean, desktop · 1930 or bank first | 9,046 | 579 | 573 | 65 | 4,350 → 79 |
| 18 clean, desktop · corrected bank and app | 7,416 | 2,291 | 695 | 478 | 1,365 → 1,463 |
| Hindi FLEURS pH, fast, desktop · general topic | 5,501 | 5,532 | 6,465 | 3,014 | 1,503 → 1,379 |
| 17 clean, desktop · coerced app installation and payment | 7,400 | 1,352 | 590 | 1,183 | 717 → 33 |

On the first candidate panel, the nine complete pairs reached useful speech in 648 ms median and 5,532 ms worst. The final repeat brought the bank correction from 2,291 ms to 695 ms. On the pH control, both repeats produced the same raw transcript. The final run delivered the first spoken sentence as text at 2,541 ms, then synthesized a generic affirmation before the explanation. The useful sentence waited 1,664 ms for its TTS headers and reached non-silent output at 6,465 ms.

The separate two-turn call played the Axis/PhonePe report followed by the ICICI/Paytm correction, without reopening the page. The useful read-back on turn two moved from **9,518 to 609 ms**. Both final cards showed ₹4,500, the original time, ICICI Bank and Paytm. Both second turns invoked `note_report` and `propose_action`. The transactional openings provide useful audio while those tools run. The general pH turn still needed model text and dynamic synthesis.

On the eight fixed-recording turns in the first candidate panel, full MP3 decode took 27–64 ms and gain connection to first non-silent frame took 56–481 ms. The longest waits were behind the stock acknowledgement.

## Additional fraud reports

Two further clean desktop WAVs tested cases outside the original ten. In the first, the caller described a ₹10,000 debit and a separate ₹200 charge on SBI without saying which was fraudulent. The first useful sentence started at 11,231 ms on baseline and 8,083 ms on the final build. Both cards recorded SBI and displayed ₹10,000 as the amount. The baseline voice read both amounts back. The final voice gave reporting instructions and later referred to both debits. The fixture grades only the bank.

In the second, the Hindi caller described approving a collect request. Baseline began its reporting instruction at 6,693 ms. The final build began a sentence explaining the collect-request mechanism at 13,431 ms. Its first instruction to report started at 22,002 ms. Both builds captured ₹8,000 and SBI and missed PhonePe, which recognition rendered as “फोन पेपर”. Both used model-generated speech on this turn. Across all twelve final turns, including the far-mic case with no useful baseline answer, median onset was 592.5 ms.

## Accuracy and coverage

The baseline and final full microphone runs both scored **14/14** labeled fields across six amounts, six banks and two payment apps. The `c92ec274` live-ASR panel scored **13/14**. All six amounts and both payment apps matched. Five of six bank labels matched. The QR report's raw bank name changed from “Kotak” to “Kortuck” and the bank stayed blank. The preceding candidate panel heard “Kotak” and scored all 14. In controlled replays of the same raw “Kortuck”, baseline repaired the bank on one attempt and left it blank on another. The candidate also left it blank. Replaying the clear “Kotak” raw recognition returned the same ₹700, Kotak Mahindra Bank, and QR scam type on both revisions. The opener made no claim about the bank.

Baseline and the first candidate both preserved the ₹5,000/SBI KYC report on desktop and Pixel and the ₹3,500/Kotak refund-link report on Pixel. The pH turn produced zero report fields. For the no-loss OTP turn, the retained voice warned against disclosing the code. Both versions still displayed the pre-existing, incorrect “Shared an OTP” scam type. The person had said the caller requested it.

Windows WebKit with the iPhone viewport exposed neither `MediaRecorder` nor `AudioContext` on either revision. The baseline timed out. The candidate displayed the retry/typing prompt. Neither run produced a spoken answer. Physical iPhone Safari, Android hardware, acoustic output and hosted-route timings remain unverified.

## Measurement

The comparison uses the round-4 application (`d314fb26`, instrumented in `6a09c1b4`) and the same prepared WAVs on isolated port 5421 with the brain on 8821. Each normal row opens a fresh Chrome page and captures the WAV with the real recorder and GPU recognizer. Pixel is Chrome device emulation. The second-turn experiment feeds two successive WAVs over Web Audio through the browser recorder. All model-backed release measurements use the existing Sonnet route through 9Router. Total host CPU immediately before each final microphone launch ranged from 37% to 65%. All ten final timing endpoints were confirmed on the Web Audio output.

The clock starts at the first visible transcript for the turn. The endpoint is the start of the first sentence that supplies an instruction, a correct specific read-back, or an explanation of the caller's topic. A greeting, “Okay”, standalone sympathy, and tool names earn no credit. The browser samples the speech output gain every 12 ms for a non-silent frame. For recorded advice it tracks the same buffer from the asset response through decode and scheduling. On older baseline traces the spoken-text marker identifies the sentence and the adjacent gain signal supplies its onset. Native speech provides browser start/end events. Acoustic and Bluetooth delay require hardware measurements.

## Where time went

On four of the seven original normal Chrome turns, the first model round produced bookkeeping calls before any text. On the desktop corrected-amount clip, `note_report` began at 3,299 ms and the round ended at 3,724 ms. The next round took another 2,887 ms to deliver text. The brain emitted its first sentence at 6,630 ms. The fast QR clip took 4,636 ms for the tool-only round and another 3,809 ms for the first text. Its first emitted sentence at 8,713 ms was sympathy. The first useful instruction reached the output at 10,490 ms after the visible transcript.

Sentence splitting was a smaller but measurable delay. On the desktop far-mic Hindi clip the first text delta came at 4,585 ms and the first emitted sentence at 5,986 ms. The resulting audio was “SBI call_1930 block_steps SBI”. On the OTP clip, the first text came at 2,874 ms and the first sentence at 3,094 ms, but the browser then waited 3,085 ms for the TTS response headers. The normal Hindi reporting-priority question spent 4,350 ms waiting for its first TTS headers. The player already synthesizes up to three sentences concurrently. A later instruction can be ready and still wait behind a spoken apology.

The server-stage table uses a common origin at brain turn start. The first text column includes any preceding tool-only round. The interval from first text to first `say` includes sentence buffering, end-of-round handling and the output guard. A server `say` may still be an acknowledgement or an unusable model fragment.

| Turn | Baseline first model event | Baseline first text | Text to first say | First candidate first say | First candidate first model text |
|---|---:|---:|---:|---:|---:|
| 01 desktop | note, 3,306 | 6,616 | 14 | 3 | 4,913 |
| 03 desktop | text, 4,588 | 4,588 | 1,398 | 5 | 7,270 |
| 06 desktop | note, 4,079 | 8,447 | 266 | 4 | 3,560 |
| 13 desktop | text, 2,879 | 2,879 | 215 | 8 | 3,698 |
| 03 Pixel | note and action proposals, 3,323 | 6,782 | 11 | 2 | 5,394 |
| 19 Pixel | note and action proposals, 4,060 | 7,897 | 1 | 3 | 6,757 |
| 15 desktop | text, 3,882 | 3,882 | 763 | 4 | 3,611 |
| 18 desktop | note and action proposal, 3,296 | 5,454 | 6 | 30 | 5,381 |
| Hindi pH desktop | text, 2,635 | 2,635 | 147 | 3,040 | 2,939 |
| 17 desktop | text, 4,139 | 4,139 | 120 | 395 | 8,488 |

## Changes retained

- Application revision `0bc58e38` contains the complete Lane S changes. Integrate the branch history from `d314fb26` so the recovery work on top of the inherited WIP is included. The early spoken line is emitted within `converseCall`. When merging other changes to the call flow, keep the per-sentence guard and the normal bookkeeping round that follows it. The two-turn replay exercises both paths in one call.
- The streamed brain can supply conditional reporting advice for a clear personal payment incident, advice about an OTP requested by a caller, or an answer about which reporting channel to contact first. It can also read back an explicit English bank correction when the caller's words, the current draft, and an entry in the bank directory agree. An active mission keeps its existing path. The usual sentence guards, notes, action proposals and confirmation rules run on the same turn.
- The two fixed English and Hindi lines have local MP3s for all five selectable voices. Hindi text in the English interface uses the corresponding Hindi voice. Only matching text uses a recording. Other sentences still go through the selected TTS route. All ten assets decoded with FFmpeg. The isolated recognizer recovered 1930 from every payment recording and the instruction against disclosing the OTP from every code recording.
- A front sentence that still lacks playable audio after 1.5 seconds can start a matching installed voice. A neural clip that arrives before native speech starts can take over. After native speech starts, the late clip is ignored. Stopping the queue cancels the pending speaker. The same 9.5-second deadline now bounds decoding as well as fetching, and an unusable audio context goes directly to device speech.

## Stalls and experiments

Holding the dynamic TTS response for “Open the transaction in your banking app” produced a native start at 9,857 ms on baseline, versus 2,635 ms and 1,850 ms on two candidate runs. Both candidate native utterances also ended. In a separate decoder fault, the baseline loaded the Hindi greeting asset but had no start and still held the queue after 20 seconds. The candidate released the queue in 9,848 ms. This machine had three installed English voices and no Hindi voice. Its native Hindi start and end were only 9 ms apart in that test, so it supplies no evidence of an intelligible Hindi greeting. The on-screen text remains available.

The cause of the historical desktop silence at 12 seconds remains undetermined. With the early Hindi sentence and dynamic synthesis alone, text arrived 334 ms into the turn and native start took over ten seconds from the transcript. With the dynamic endpoint held, the recorded Hindi instruction produced non-silent output **583 ms** after the transcript. On the original stalled baseline, the native API had reported a start at about 14.2 s.

A third fault suspended Chrome's real audio context after the Hindi greeting decoded. The player announced a start at 1,308 ms even though the gain stayed silent and the queue was still blocked after 20 s. The repaired queue resumes the audio clock before scheduling. Repeating the same fault produced the first non-silent frame at **232 ms** from the playback request and released the queue at **5,233 ms**. A regression test covers the separate case where the browser refuses to resume.

A general instruction to speak before bookkeeping was tried and removed. On the Hindi pH control, meaningful audio started at 5,501 ms on baseline and 5,512 ms with that instruction. A separate text-only 9Router comparison used the same four synthetic requests and tool set. Haiku supplied the correct ICICI/Paytm read-back at 2,353 ms versus 5,619 ms on Sonnet, but on both incident probes it omitted the explicit action proposal that Sonnet emitted. Its first useful answer on the police-impersonation probe also took 3,909 ms before synthesis. On the pH control Haiku produced a substantive sentence at 2,780 ms before synthesis, versus 3,109 ms for Sonnet. The verified UPI definition took 1,260 ms versus 1,221 ms. A second advertised route, `ag/gemini-3.8-flash-low`, returned HTTP 503 on the correction probe after the router client retried. The default remains `cc/claude-sonnet-5-5`.

A final isolated prompt experiment asked Sonnet to start a general explanation with one short fact. The same raw Hindi pH transcript produced useful speech at 5,564 and 7,358 ms on two fresh browser replays. The second answer still opened with generic agreement. The original prompt remains in the application.

## Reproduce on the isolated pair

Use the prepared WAVs and Playwright installation described in [VOICE_E2E.md](VOICE_E2E.md). Export `brain/` and `prototype/` from `6a09c1b4` to an ignored directory for the control and make the same prototype dependencies available there. Run one revision at a time. Use the same model and GPU service for both.

Start the selected brain with `BRAIN_PORT=8821`, `BRAIN_MODEL=cc/claude-sonnet-5-5`, `NINEROUTER_URL=http://127.0.0.1:20128/v1`, `TURANT_STT_URL=http://127.0.0.1:8792` and `BRAIN_ALLOWED_ORIGINS=http://localhost:5421,http://127.0.0.1:5421`. Load the existing private brain and STT environment files into that process. Supply the same fresh, process-local proxy secret to the isolated site and brain. Start both at BelowNormal priority and check site health for `available: true` and `stt: true`. Substitute the selected revision path in the two service commands.

```powershell
node --import ./harness/voice_speed_trace.mjs <revision>/brain/server.mjs --demo
node harness/voice_tune_site.mjs <revision>/prototype 5421 8821
```

Run these measurements serially from the worktree root. Use distinct output paths for each revision. Speed traces check total host CPU before every browser launch and wait while it exceeds 70%.

```powershell
$site = 'http://localhost:5421'
$run = 'harness/.voice-e2e/speed2'
node harness/e2e_voice.mjs --url $site --speed-trace --device desktop --only fraud-01__clean,fraud-03__far,fraud-06__fast,fraud-13__clean,fraud-15__clean --observe-audio-ms 6500 --out "$run/desktop-replay.json"
node harness/e2e_voice.mjs --url $site --speed-trace --device pixel --only fraud-03__far,fraud-19__fast --observe-audio-ms 6500 --out "$run/pixel-replay.json"
node harness/e2e_voice.mjs --url $site --speed-trace --device desktop --only fraud-18__clean,hi-10135688561274120767__fast,fraud-17__clean --observe-audio-ms 6500 --out "$run/controls-replay.json"
node harness/e2e_voice.mjs --url $site --speed-trace --device desktop --only fraud-14__clean,fraud-16__clean --observe-audio-ms 6500 --out "$run/holdout-replay.json"
node harness/e2e_voice.mjs --url $site --speed-trace --device desktop --only fraud-01__clean --follow-up fraud-18__clean --observe-audio-ms 6500 --out "$run/followup-replay.json"
node harness/e2e_voice.mjs --url $site --speed-trace --device desktop --only fraud-15__clean --fault tts-stall --out "$run/stalled-replay.json"
node harness/voice_speed_playback.mjs $site tts-stall "$run/queue-tts.json"
node harness/voice_speed_playback.mjs $site decode-stall "$run/queue-decode.json"
node harness/voice_speed_playback.mjs $site context-suspend "$run/queue-context.json"
```

For a post-recognition comparison, add `--replay-stt <previous-browser-result.json>` and select the same clip and device. This uses the saved raw STT response, including its errors. The full brain, repair and playback still run. Stop the two isolated service PIDs after the measurements.

At `0bc58e38`, `node --test brain/` passed all 77 tests, and `npx tsc --noEmit -p .` exited successfully in `prototype/`. Vitest passed all 489 tests across 38 files with a 30-second test timeout and one worker.

The original traces are in [speed2](.voice-e2e/speed2/). The two candidate panels and final gate logs are in [first candidate](.voice-e2e/speed2/resume/final/) and [final repeat](.voice-e2e/speed2/resume/release/). Controlled replays and model comparisons are in [resume](.voice-e2e/speed2/resume/). These machine-local directories are ignored by Git.
