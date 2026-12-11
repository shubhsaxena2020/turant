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
