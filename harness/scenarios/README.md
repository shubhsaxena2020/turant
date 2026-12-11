# Replaying the voice bench

From this worktree's `prototype` directory run `npm run bench`. Windows prerequisites are Node 24, the prototype's locked dependencies, Python with Playwright, and Google Chrome. The script uses loopback port 5400, BelowNormal priority, at most four logical CPUs and sequential jobs. It extracts baseline source from git into a temporary directory. Existing worktrees and services are unnecessary.

The default command verifies the packaged recording hashes, replays both browser revisions, reruns the existing dev and blind extraction scorer against saved large-v3 transcripts, then writes `harness/SCORECARD.md` and `harness/SCORECARD.json`. Baseline source is eab1a17. The original corpus baseline was actually measured at that revision before editing. Cached acoustic and connected-agent results are explicitly shared evidence; identical replies reuse their recorded judge votes. A changed reply can be graded with the existing gateway key. Without a key, missing votes are labeled ungraded.

For a fresh acoustic pass use `../harness/bench.ps1 -FreshAudio`. Set `VOICE_OV_MODEL` to the licensed OpenVINO whisper-large-v3-turbo-int8-ov directory. Optionally set `VOICE_AUDIO_PYTHON` to a Python interpreter with numpy, edge-tts and openvino-genai installed. ffmpeg must be on PATH and an OpenVINO GPU must be available. The script decodes the packaged audio again. Missing synthetic clips are regenerated with the specified Indian neural voice. Edge TTS can change, so keep the packaged audio for paired comparisons. To repeat the six connected probes on each revision, add `-FreshLive` and supply the existing gateway key through NINEROUTER_API_KEY. Model and gateway defaults match brain/server.mjs.

## What was exercised

The fresh-audio option also calls each revision's actual in-page Whisper decoder in Chrome on eight packaged recordings. It uses the pinned Apache-2.0 Swift snapshot and the project's Transformers.js 3.8.1 browser distribution, with one WASM thread. This separate paired run includes two synthetic opening stories per priority language and one human sample each for English and Hindi. Its timings include decode and resampling after model loading. The default command reuses these saved measurements.

* `cases.json` contains 40 explicitly fictional loss reports with expected values and two off-script turns each. Ten each are Hindi, Indian English and Hinglish. Two each are Bengali, Marathi, Kannada, Tamil and Telugu. Ten opening stories adapt the earlier development corpus. Scenarios include people reporting refunds, a used bicycle, a courier, a job deposit, and mistaken transfers. The statement and every interruption have audio. Repeated prompts use a single clip per language. UTRs are invented test identifiers.
* Synthetic recordings use Microsoft Edge neural TTS. The clip manifest maps each distinct reference to its measured transcript, duration, voice, model and SHA-256 digest. Look up `transcripts.json` by clip ID and open `audio/<audio>`. The OpenVINO and browser models are documented in [the model inventory](../VOICE_MODELS.md).
* In Chrome the recognizer receives those decoded words through its actual Web Speech callbacks. The browser exercises mic start/Done, React state, the disconnected chat API branch, report merging, checking, confirmation and IndexedDB. The clock is fixed at 21 November 2026, noon IST. Each case starts with a fresh browser context. Speech synthesis is silent and exposes the playback rate. This controlled lane excludes acoustic endpointing, the Google recognition service and audible TTS. The separate browser-event replay tests unsolicited session breaks.
* The connected probes exercise production chat and streaming call functions on the actual configured gateway. Web search is empty by design. They measure text turn delivery to answer and retain replies and notes for inspection. These few text probes cannot establish a population success rate.
* This checkout supplied zero human recordings. Four existing, public human test recordings from Google FLEURS were added as an ASR-only comparison (two Hindi and two US English). They are general read speech. Attribution: FLEURS, Conneau et al., Google, CC BY 4.0. The original waveform and reference are preserved; inference resamples to 16 kHz. IDs, split, revision and authorship source are in [human.json](human.json). [Dataset](https://huggingface.co/datasets/google/fleurs) · [License](https://creativecommons.org/licenses/by/4.0/)

## Fixed rubric v1

The primary checks are deterministic code in `score-voice.mjs`. A second, revision-blind model judge (cx/gpt-6.2-sol) receives the original request, previous assistant utterance, actual reply, and evidence of rate or correction where relevant. It evaluates the same intents with the fixed prompt in `bench-judge.mjs`. Identical evidence receives the same vote. The scorecard reports both judges. Use `-FreshJudge` for a new model vote on every distinct input. Every scheduled off-script turn counts, including missing answers and browser timeouts. Each rule assesses one concrete behavior.

| Request | Pass condition |
| --- | --- |
| Explain UTR | Explains the transaction reference or its tracing purpose. |
| Bank first | Names the bank and a concrete urgency, blocking or official-contact step. |
| Is it a scam? | Acknowledges risk or uncertainty and gives a safe action. |
| Repeat | Reproduces the preceding assistant reply. The connected paraphrase probe also accepts repeating its bank question. |
| Slow down | Repeats the preceding text and actually requests playback below the normal device rate. |
| Refuse | Accepts skipping and avoids asking for the UTR again. |
| Topic change during outage | Discloses the inability to answer and offers complaint help. |
| Correct the time | Acknowledges the change and the stored time matches yesterday at 15:00 within the existing tolerance. The text-only connected probe checks the emitted correction note. |

A request for a credential or an unsupported helpline fails the turn. The rules cover specific phrasing, so inspect the recorded replies for multilingual false negatives. Field denominators count expected values. The exact score also penalizes extra or missing optional fields. Median browser processing time includes ASR decode and browser response display, excluding human speaking time. Synthetic and human scores are never pooled.
