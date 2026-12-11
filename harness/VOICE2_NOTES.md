# Voice 2 verification

## Microphone and in-page recognition

The starting commit on `voice2` was `e1e1d3f`. It adds the brief to `6f9ed8e` without changing the voice implementation. The phase-one report and audio were available in sibling commit `93c6146`; the harness reads those Git objects in this checkout.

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

A wider detection replay covered every recording from the phase-one manifest, including 74 synthesized stories and four human speech clips. Out of 78 recordings, detection went from 78 to 78 for clean speech, 75 to 78 at −20 dB and 0 to 77 at −30 dB. Each of the four noisy mixtures went from 77 to 78. These are detector counts across the full bench. The WER table uses the paired transcription subset. Run `python harness/voice2_asr.py --detect-all` to reproduce. [Full detection results](reports/voice2-detection.json)

Removing speech from the same mixtures exposed false starts in the first adaptive implementation. It fired on 77 of 78 train backgrounds and 55 of 78 street backgrounds at each level. Raising the relative threshold to 2.5 times the room floor retained the speech counts above. The final detector and baseline each fired on **0 of 312 noise-only controls**. The one remaining −30 dB miss was a human English recording. These results cover generated backgrounds with the tested modulation and spectra.

Run `python harness/voice2_asr.py` from the repository root. It verifies the original audio hashes against Git object `93c6146`, uses seed 1930 and loopback port 5500, and compares to `e1e1d3f`. The detector replay runs the app's speech-band filters and calibrated threshold on audio frames. The mixtures use generated train rumble and modulated street noise. Physical laptop microphones, actual trains, OS echo suppression, mobile Web Speech and human whispers still need listening tests. Attenuating ordinary speech preserves consonants that a real whisper can lose. On phones using browser recognition, the listening indicator follows recognition activity. The low-input hint requires a measured microphone level. [Raw transcripts and counts](reports/voice2-mic.json)

## Amounts and recognition hints

When an amount or identifier is expected, the listening window allows at least 3.8 seconds of silence. Recognized numeric endings also extend the wait. The existing 45-second recording cap still applies to the metered path. The browser smoke test exercises amount confirmation in guided input, typed chat and a live call with injected recognition results.

The existing number parser normalizes all nine requested English, Hindi and Hinglish forms. Each now has tests for both story extraction and a direct answer. Before this change, three of the four near-misses returned no amount and “ten tousand” returned ₹10 in amount-answer mode. All four now show ₹10,000 as a possible amount only after an amount question. The report receives the value on explicit confirmation. Free-conversation model history omits the proposed number until accepted.

The Web Speech path requests domain phrases at a modest boost where supported and supplies the grammar on legacy implementations. A recognizer that rejects phrase bias retries without it. A browser exposing the property does not prove its speech service uses the hints. Transformers.js 3.8.1 has no native Whisper `prompt_ids` path. The measured Swift decoder retains its language token and unprompted transcription. Phase one's separate prompt experiment measured mixed accuracy. [Previous prompt experiment](VOICE_MODELS.md) · [Web Speech phrase support](https://developer.mozilla.org/en-US/docs/Web/API/SpeechRecognition/phrases)

## Playback and voice selection

Chrome ran the production sentence queue against the actual local TTS route. The route contacted Edge for uncached speech. A Web Audio tap measured the first rendered signal above RMS 0.002 and the interval between the last and first above-threshold frames across each sentence boundary. Resolution was about 5 ms. This excludes the brain's time to produce text and the loudspeaker's physical delay.

| Three-sentence sequence | First sound before → after | Two sentence gaps before → after |
| --- | ---: | --- |
| Fresh page, “Okay” then “One moment” then a bank question | 1005 → 37 ms | 1411 / 1152 → 69 / 61 ms |
| Same lines repeated from memory | 285 → 35 ms | 1411 / 1144 → 51 / 69 ms |
| Three new sentences requiring synthesis | 1376 → 317 ms | 1139 / 1120 → 72 / 61 ms |

The three paired sequences reached first sound within 600 ms in the final run. Two additional sets of new sentences on warm sockets started in 1,037 and 1,155 ms, missing the target. Their first HTTP bytes arrived in 944 and 1,072 ms. In the paired three-request sample the median novel request duration went from 1,085 to 818 ms. The first novel sentence played in 317 ms, before its 356 ms transfer finished. All ten sentence boundaries in the final run measured 51–80 ms. A prior run also captured a 477 ms gap when the second request took 1,841 ms to deliver its first byte. [Earlier streaming trial](reports/voice2-playback-stream-trial1.json)

The API forwards MP3 packets as they arrive. The first uncached sentence can start when the browser decodes a playable prefix. The queue crossfades into the full decode at the matching offset and caches a complete clip for replay. Browsers that require a complete MP3 use the full decode. The Chrome test held back the tail of a real MP3, observed playback start, then released the tail and verified that the two buffers met at the same sample position with an 8 ms overlap.

At baseline the call already prefetched sentences, but restarted HTMLAudio for each MP3 and retained Edge's leading and trailing silence. The new queue uses one AudioContext, keeps two sentences ahead, trims quiet edges and overlaps their envelopes by 8 ms. Stopping the queue silences scheduled sources and discards late loads. A failed sentence can use the device voice. The API leases idle sockets per voice and keeps the existing −4% prosody rate with neutral pitch. [Baseline timings](reports/voice2-playback-before.json) · [Changed timings](reports/voice2-playback-after.json)

All 21 Edge voices in the ten requested locales were returned by msedge-tts, synthesized with the same three sample lines per language, and checked for playable audio. The seven app speaking languages expose both female and male choices. English also has Neerja Expressive. The English default is Neerja Expressive. The other locales each offered one female voice. These choices use existing neural voices. Warmth is a listener preference. Training and cloning are outside this run.

The audio gallery opens directly from disk. All 63 short clips together occupy 1,290,384 bytes and double as app assets for the greeting, acknowledgement and waiting line. The built-app smoke test verified a selected Hindi male preview, persistence across reload, live call settings, resuming listening, a real low-level signal in the meter, and rejection/acceptance before an amount reached IndexedDB. In the integrated app, the account's /profile page exposes all ten voice-preview languages. The selected voices are saved on this device. [Voice gallery](voices/index.html)

Replay from the repo root with `python harness/voice2_playback.py before` and `python harness/voice2_playback.py after`. Recheck the checked-in samples with `node harness/voices/generate.mjs` or regenerate with `--refresh`. For the UI check, build `prototype` then run `python harness/voice2_ui.py`. The UI check uses an automatically assigned loopback port.

On application commit `7f29e6b`, all 358 tests in 20 files passed and `npm run build` completed. The Chrome smoke test also passed with all ten profile locales, a live shared recognition track, explicit confirmation in all three conversation screens, and an injected microphone signal interrupting the greeting and returning the call to listening. The catalog matched the complete live Edge listing for those ten locales. The built-app test uses controlled microphone and recognition inputs. Speaker preference, physical echo and mobile-device timing still need an owner listening test.

## Licensed human speech

The replay uses 100 seeded utterances from Google FLEURS Hindi (`hi_in` test, 418 recordings, revision `70bb2e84b976b7e960aa89f1c648e09c59f894dd`, CC BY 4.0) and 100 from AI4Bharat NPTEL2020 Indian English (v0.1, the 1,000-clip Pure Set with corrected transcripts). NPTEL2020 identifies the source lectures as YouTube Creative Commons Attribution and does not specify a license version. Each selected English clip retains its source title, uploader and URL in the raw report. The samples contain read Hindi sentences and English technical lectures. [FLEURS dataset card and license](https://huggingface.co/datasets/google/fleurs) · [NPTEL2020 source and license](https://github.com/AI4Bharat/NPTEL2020-Indian-English-Speech-Dataset)

To reproduce, run `python harness/voice2_dataset.py` and then `python harness/voice2_asr.py --dataset harness/audio/voice2-dataset/manifest.json`. Each language uses a fresh RNG seeded with 1930 and samples sorted clip IDs without replacement. The same SHA-256-identified waveform and reference are used for both decodes. Audio and model weights stay in the ignored local cache.

| Human speech | Recordings | Reference words | Detected before → after | Decoder word errors before → after | Decoder WER before → after | WER including missed recordings |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Hindi, FLEURS test | 100 | 2,622 | 94 → 100 | 2,725 → 2,732 | 103.93% → 104.20% | 103.59% → 104.20% |
| Indian English, NPTEL2020 Pure Set | 100 | 1,758 | 100 → 100 | 539 → 545 | 30.66% → 31.00% | 30.66% → 31.00% |

Detection improved for six Hindi recordings. Literal decoder WER rose slightly in both languages. All 100 updated Hindi transcripts lacked Devanagari, while the references use it. Script differences count as substitutions, and inserted words can push WER above 100%. This score does not establish how intelligible the Romanized output was to a Hindi speaker. The final detector was replayed on all 200 original waveforms after the noise-floor adjustment. The acoustic decodes and reference texts were identical to the paired experiment. All 200 unique file hashes, 400 scored transcripts and 100 English source attributions were verified. [Paired human transcripts and counts](reports/voice2-dataset.json)
