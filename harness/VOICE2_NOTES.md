# Voice 2 verification

## Microphone and in-page recognition

Three fictional stories from the phase-one bench were replayed in English, Hindi and Hinglish. The same audio bytes went through the baseline and changed application transcribers in Chrome, using the pinned Swift q8 model and one WASM thread. Each condition has 53 reference words across three clips. WER counts insertions, substitutions and deletions after case and punctuation normalization. A clip that the replay gate rejects counts as an empty transcript.

| Synthetic condition | Detected before | Detected after | WER before | WER after |
| --- | ---: | ---: | ---: | ---: |
| Clean | 3/3 | 3/3 | 50.9% | 50.9% |
| Original amplitude −20 dB | 3/3 | 3/3 | 54.7% | 50.9% |
| Original amplitude −30 dB | 0/3 | 3/3 | 100.0% | 52.8% |
| Train model, 5 dB SNR | 3/3 | 3/3 | 54.7% | 54.7% |
| Train model, 10 dB SNR | 3/3 | 3/3 | 58.5% | 58.5% |
| Street model, 5 dB SNR | 3/3 | 3/3 | 58.5% | 58.5% |
| Street model, 10 dB SNR | 3/3 | 3/3 | 56.6% | 56.6% |

At −30 dB the old gate discarded all three recordings. Forcing both decoders to read those files gave 52.8% WER on each. The gain in that condition comes from admitting the recordings. Recognition in the two synthetic noise environments stayed level. Hindi and Hinglish script differences count as errors in literal WER.

Run `python harness/voice2_asr.py` from the repository root. It verifies the original audio hashes against Git object `93c6146`, uses seed 1930 and loopback port 5500, and compares to `e1e1d3f`. The detector replay runs the app's speech-band filters and calibrated threshold on audio frames. The mixtures use generated train rumble and modulated street noise. Physical laptop microphones, actual trains, OS echo suppression, mobile Web Speech and human whispers still need listening tests. Attenuating ordinary speech preserves consonants that a real whisper can lose. On phones using browser recognition, the listening indicator follows recognition activity. The low-input hint requires a measured microphone level. [Raw transcripts and counts](reports/voice2-mic.json)

## Amounts and recognition hints

The existing number parser normalizes all nine requested English, Hindi and Hinglish forms. Each now has tests for both story extraction and a direct answer. Before this change, three of the four near-misses returned no amount and “ten tousand” returned ₹10 in amount-answer mode. All four now show ₹10,000 as a possible amount only after an amount question. The report receives the value on explicit confirmation. Free-conversation model history omits the proposed number until accepted.

The Web Speech path requests domain phrases at a modest boost where supported and supplies the grammar on legacy implementations. A recognizer that rejects phrase bias retries without it. A browser exposing the property does not prove its speech service uses the hints. Transformers.js 3.8.1 has no native Whisper `prompt_ids` path. The measured Swift decoder retains its language token and unprompted transcription. Phase one's separate prompt experiment measured mixed accuracy. [Previous prompt experiment](VOICE_MODELS.md) · [Web Speech phrase support](https://developer.mozilla.org/en-US/docs/Web/API/SpeechRecognition/phrases)

## Playback and voice selection

Chrome ran the production sentence queue against the actual local TTS route. The route contacted Edge for uncached speech. A Web Audio tap measured the first rendered signal above RMS 0.002 and the interval between the last and first above-threshold frames across each sentence boundary. Resolution was about 5 ms. This excludes the brain's time to produce text and the loudspeaker's physical delay.

| Three-sentence sequence | First sound before → after | Two sentence gaps before → after |
| --- | ---: | --- |
| Fresh page, “Okay” then “One moment” then a bank question | 1005 → 29 ms | 1411 / 1152 → 59 / 61 ms |
| Same lines repeated from memory | 285 → 35 ms | 1411 / 1144 → 51 / 61 ms |
| Three new sentences requiring synthesis | 1376 → 1115 ms | 1139 / 1120 → 69 / 69 ms |

The sub-600 ms target was reached for the packaged opener and memory replay. The first novel sentence missed it. In these single runs the median request for the three novel sentences went from 1085 to 1266 ms. A separate direct upstream probe found that even the first audio packet could take 438–1323 ms on an already-connected socket. A fresh connection took 615 ms before synthesis. Network and Edge latency vary. The app decodes one sentence at a time and can start on the first ready sentence while later sentences are being synthesized.

At baseline the call already prefetched sentences, but restarted HTMLAudio for each MP3 and retained Edge's leading and trailing silence. The new queue uses one AudioContext, keeps two sentences ahead, trims quiet edges and overlaps their envelopes by 8 ms. Stopping the queue silences scheduled sources and discards late loads. A failed sentence can use the device voice. The API leases idle sockets per voice and keeps the existing −4% prosody rate with neutral pitch. [Baseline timings](reports/voice2-playback-before.json) · [Changed timings](reports/voice2-playback-after.json)

All 21 Edge voices in the ten requested locales were returned by msedge-tts, synthesized with the same three sample lines per language, and checked for playable audio. The seven app speaking languages expose both female and male choices. English also has Neerja Expressive. The English default is Neerja Expressive. The other locales each offered one female voice. These choices use existing neural voices. Warmth is a listener preference. Training and cloning are outside this run.

The audio gallery opens directly from disk. All 63 short clips together occupy 1,290,384 bytes and double as app assets for the greeting, acknowledgement and waiting line. The built-app smoke test verified a selected Hindi male preview, persistence across reload, live call settings, resuming listening, a real low-level signal in the meter, and rejection/acceptance before an amount reached IndexedDB. This revision had no profile screen or server profile settings field, so a small local Profile screen exposes per-language preferences. [Voice gallery](voices/index.html)

Replay from the repo root with `python harness/voice2_playback.py before` and `python harness/voice2_playback.py after`. Recheck the checked-in samples with `node harness/voices/generate.mjs` or regenerate with `--refresh`. For the UI check, build `prototype` then run `python harness/voice2_ui.py`. The browser checks use port 4500 sequentially.
