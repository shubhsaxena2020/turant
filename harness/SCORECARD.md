# Voice scorecard

40 fictional reports in eight speech groups. The paired browser run starts in Chat, then disconnects the brain. It feeds measured GPU transcripts through Web Speech callbacks in Chrome, opens the real complaint review and confirms into IndexedDB. A completion requires all four required values to match. The stricter exact score includes optional and spurious fields.

Before = eab1a17. After = this checkout. Both receive identical audio transcripts. End-of-speech processing time adds measured GPU decode to browser delivery and response display. It excludes capture silence, model download, audible playback and network latency.

## Synthetic audio to confirmed complaint

| Speech | Complete, before → after | Exact, before → after | Off-script, before → after | Median processing ms, before → after |
|---|---|---|---|---|
| en | 5/10 (50.0%) → 7/10 (70.0%) | 5/10 (50.0%) → 7/10 (70.0%) | 0/20 (0.0%) → 16/20 (80.0%) | 526.0 → 735.0 |
| hi | 4/10 (40.0%) → 6/10 (60.0%) | 3/10 (30.0%) → 5/10 (50.0%) | 0/20 (0.0%) → 20/20 (100.0%) | 754.0 → 936.5 |
| hinglish | 4/10 (40.0%) → 4/10 (40.0%) | 3/10 (30.0%) → 3/10 (30.0%) | 0/20 (0.0%) → 18/20 (90.0%) | 765.5 → 984.0 |
| bn | 0/2 (0.0%) → 0/2 (0.0%) | 0/2 (0.0%) → 0/2 (0.0%) | 0/4 (0.0%) → 2/4 (50.0%) | 506.0 → 733.0 |
| ta | 0/2 (0.0%) → 0/2 (0.0%) | 0/2 (0.0%) → 0/2 (0.0%) | 0/4 (0.0%) → 0/4 (0.0%) | 538.5 → 728.5 |
| te | 0/2 (0.0%) → 0/2 (0.0%) | 0/2 (0.0%) → 0/2 (0.0%) | 0/4 (0.0%) → 2/4 (50.0%) | 814.0 → 1009.5 |
| mr | 1/2 (50.0%) → 1/2 (50.0%) | 1/2 (50.0%) → 1/2 (50.0%) | 0/4 (0.0%) → 2/4 (50.0%) | 724.0 → 989.0 |
| kn | 1/2 (50.0%) → 1/2 (50.0%) | 1/2 (50.0%) → 1/2 (50.0%) | 0/4 (0.0%) → 2/4 (50.0%) | 2435.5 → 2522.5 |
| all | 15/40 (37.5%) → 19/40 (47.5%) | 13/40 (32.5%) → 17/40 (42.5%) | 0/80 (0.0%) → 62/80 (77.5%) | 692.0 → 867.0 |

### Model judge of off-script replies

The table above uses deterministic checks. A separate judge, cx/gpt-6.2-sol, graded the same replies against a fixed rubric, without revision labels. Identical evidence received one shared vote. [Votes and reasons](reports/voice-judge.json)

| Audio | Speech | Before | After |
|---|---|---:|---:|
| synthetic | en | 0/20 (0.0%) | 15/20 (75.0%) |
| synthetic | hi | 0/20 (0.0%) | 20/20 (100.0%) |
| synthetic | hinglish | 0/20 (0.0%) | 18/20 (90.0%) |
| synthetic | bn | 0/4 (0.0%) | 1/4 (25.0%) |
| synthetic | ta | 0/4 (0.0%) | 2/4 (50.0%) |
| synthetic | te | 0/4 (0.0%) | 2/4 (50.0%) |
| synthetic | mr | 0/4 (0.0%) | 2/4 (50.0%) |
| synthetic | kn | 0/4 (0.0%) | 2/4 (50.0%) |
| synthetic | all | 0/80 (0.0%) | 62/80 (77.5%) |
| connected text probes | all | 3/6 (50.0%) | 3/6 (50.0%) |

### Expected fields correctly saved (synthetic)

| Speech | Amount | Date/time | Bank | UTR | Scam type |
|---|---|---|---|---|---|
| en | 9 → 9 / 10 | 8 → 10 / 10 | 10 → 10 / 10 | 0 → 0 / 1 | 8 → 8 / 10 |
| hi | 10 → 10 / 10 | 6 → 8 / 10 | 10 → 10 / 10 | 0 → 0 / 1 | 8 → 8 / 10 |
| hinglish | 8 → 8 / 10 | 8 → 8 / 10 | 10 → 10 / 10 | 0 → 0 / 1 | 7 → 7 / 10 |
| bn | 2 → 2 / 2 | 1 → 1 / 2 | 1 → 1 / 2 | — | 0 → 0 / 2 |
| ta | 0 → 0 / 2 | 1 → 1 / 2 | 2 → 2 / 2 | — | 2 → 2 / 2 |
| te | 1 → 1 / 2 | 1 → 1 / 2 | 2 → 2 / 2 | — | 1 → 1 / 2 |
| mr | 2 → 2 / 2 | 2 → 2 / 2 | 2 → 2 / 2 | — | 1 → 1 / 2 |
| kn | 1 → 1 / 2 | 2 → 2 / 2 | 1 → 1 / 2 | — | 2 → 2 / 2 |
| all | 33 → 33 / 40 | 29 → 33 / 40 | 38 → 38 / 40 | 0 → 0 / 3 | 29 → 29 / 40 |

## Recognition on packaged recordings

Each distinct clip is counted once. OpenVINO turbo ran on Intel GPU. The same ASR output and latency apply to both browser revisions. Human clips are held-out FLEURS read speech and have no complaint or off-script labels. A dash means no applicable observations.

| Audio | Speech | Clips | WER %, before → after | CER %, before → after | Median ASR ms, both |
|---|---|---:|---:|---:|---:|
| synthetic | en | 18 | 11.1 → 11.1 | 7.2 → 7.2 | 646.5 |
| synthetic | hi | 18 | 32.8 → 32.8 | 25.2 → 25.2 | 1167.0 |
| synthetic | hinglish | 18 | 91.6 → 91.6 | 90.8 → 90.8 | 1036.0 |
| synthetic | bn | 4 | 81.4 → 81.4 | 45.5 → 45.5 | 1327.5 |
| synthetic | ta | 4 | 52.5 → 52.5 | 25.5 → 25.5 | 905.5 |
| synthetic | te | 4 | 85.0 → 85.0 | 41.3 → 41.3 | 1648.0 |
| synthetic | mr | 4 | 57.5 → 57.5 | 20.2 → 20.2 | 1222.0 |
| synthetic | kn | 4 | 70.3 → 70.3 | 136.8 → 136.8 | 2182.5 |
| synthetic | all | 74 | 49.0 → 49.0 | 44.0 → 44.0 | 729.0 |
| human | hi | 2 | 31.3 → 31.3 | 6.7 → 6.7 | 1767.5 |
| human | en | 2 | 7.5 → 7.5 | 2.4 → 2.4 | 537.0 |
| human | all | 4 | 22.1 → 22.1 | 5.0 → 5.0 | 974.5 |

### Actual in-page fallback in Chrome

Paired calls to the shipping transcribe() on the same recordings. Swift q8, WASM, one worker. Warm decode time includes resampling and excludes loading the model. The human English speaker is American. Sample sizes are small.

| Audio | Speech | Clips | WER %, before → after | CER %, before → after | Median warm ms, before → after |
|---|---|---:|---:|---:|---:|
| synthetic | en | 2 | 27.9 → 27.9 | 16.0 → 16.0 | 6683.0 → 6606.5 |
| synthetic | hi | 2 | 111.9 → 111.9 | 113.8 → 113.8 | 6879.0 → 6841.0 |
| synthetic | hinglish | 2 | 53.8 → 53.8 | 29.0 → 29.0 | 6692.0 → 6703.5 |
| human | en | 1 | 15.8 → 15.8 | 21.0 → 21.0 | 6026.0 → 6276.0 |
| human | hi | 1 | 100.0 → 100.0 | 107.5 → 107.5 | 6860.0 → 6907.0 |

## Existing synthetic large-v3 corpus

All scheduled transcripts scored. The full JSON includes all lanes, languages, precision, recall and F1. Clean expected-field accuracy below uses correct/expected.

| Set | Clean n | Fully correct %, before → after | WER %, before → after | CER %, before → after | Amount | Time | Bank | UTR | Scam type |
|---|---:|---|---|---|---|---|---|---|---|
| development | 600 | 70.5 → 70.5 | 56.9 → 56.9 | 32.5 → 32.5 | 84.5 → 84.5 | 86.4 → 86.4 | 87.4 → 87.4 | 46.7 → 46.7 | 86.3 → 86.3 |
| blind | 180 | 66.1 → 66.1 | 56.7 → 56.7 | 30.0 → 30.0 | 85.3 → 85.3 | 92.7 → 92.7 | 84.2 → 84.2 | 66.7 → 66.7 | 84.9 → 84.9 |

## Connected agent (fictional text input)

Six fresh-turn probes per revision through the real gateway model cc/claude-sonnet-5-5. Chat timings end at the completed reply, call timings at the first streamed sentence. Search returns no results in this lane. Each row is one trial.

| Mode | Language | Request | Handled before → after | First reply ms before → after |
|---|---|---|---|---|
| chat | en | utr | 1 → 1 | 3136.0 → 2551.0 |
| call | hi | bank | 1 → 1 | 5145.0 → 5745.0 |
| chat | hinglish | scam | 1 → 1 | 6991.0 → 3090.0 |
| call | en | skip | 1 → 1 | 2051.0 → 3275.0 |
| chat | en | correction | 1 → 1 | 3955.0 → 4910.0 |
| call | en | repeat | 1 → 1 | 1596.0 → 1518.0 |

## Regression and provenance

Controlled synthetic recognizer events with a session break preserved the tail in 0/3 before and 3/3 after. This test uses no acoustic model.

Rubric and replay instructions are in [the bench guide](scenarios/README.md). Machine counts and per-turn decisions are in [SCORECARD.json](SCORECARD.json). Raw browser replies and timings are in [voice-browser.json](reports/voice-browser.json). Human recordings are credited in [human.json](scenarios/human.json).
