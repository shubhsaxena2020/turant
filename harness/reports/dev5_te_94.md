# Turant pipeline eval: dev5_te_94

Generated 2026-11-30T15:11:16.220Z. Extractor: `..\prototype\src\lib\extract.ts`. 42 cases, 24 ASR transcripts scored.
Speech: edge-tts Indian neural voices (2 per language, 3 for en) -> 16 kHz mono -> optional synthetic noise -> local Whisper large-v3-turbo (int8, OpenVINO) with the language token forced -> `extractFields` / `interpret` / `parseCorrection`. Fixed clock: Sat Nov 21 2026 12:00:00 GMT+0530 (India Standard Time).

## Headline

| Input | Runs | Case fully correct % | Unambiguous-only % | Field P | Field R | Field F1 | WER % | CER % |
|---|---|---|---|---|---|---|---|---|
| Reference text (perfect ASR) | 42 | 100.0 | 100.0 | 100.0 | 100.0 | 100.0 | - | - |
| ASR clean, normal rate | 0 | - | - | - | - | - | - | - |
| ASR noise 15 dB | 0 | - | - | - | - | - | - | - |
| ASR noise 5 dB | 0 | - | - | - | - | - | - | - |
| ASR rate -15% / +15% | 0 | - | - | - | - | - | - | - |
| ASR all (forced language) | 24 | 79.2 | 79.2 | 100.0 | 93.4 | 96.6 | 15.4 | 3.2 |

**Ceiling for extract.ts work alone** (every `extractor` and `extractor_form` error below fixed, ASR unchanged): -% of clean runs and 83.3% of all runs fully correct. Per language (clean): hi -%, en -%, bn -%, ta -%, te -%, mr -%, kn -%. The rest needs ASR changes.

"Case fully correct": every expected field right and nothing spurious. Field P/R/F1 are micro-averaged over all fields (a wrong value counts as both a false positive and a false negative). WER/CER are against the native-script reference after light normalisation; Whisper's choice of digits vs number words and Latin vs native script inflates them, so read WER as relative, not absolute.

## Per field

| Field | Support | Ref P | Ref R | Ref F1 | ASR-clean P | ASR-clean R | ASR-clean F1 | ASR-all F1 |
|---|---|---|---|---|---|---|---|---|
| amount | 39 | 100.0 | 100.0 | 100.0 | - | - | - | 100.0 |
| time | 22 | 100.0 | 100.0 | 100.0 | - | - | - | 100.0 |
| scamType | 34 | 100.0 | 100.0 | 100.0 | - | - | - | 97.4 |
| bank | 21 | 100.0 | 100.0 | 100.0 | - | - | - | 90.9 |
| paymentApp | 17 | 100.0 | 100.0 | 100.0 | - | - | - | 100.0 |
| utr | 0 | - | - | - | - | - | - | - |
| suspectUpi | 1 | 100.0 | 100.0 | 100.0 | - | - | - | - |
| suspectPhone | 3 | 100.0 | 100.0 | 100.0 | - | - | - | 66.7 |
| suspectAccount | 0 | - | - | - | - | - | - | - |
| intent | 0 | - | - | - | - | - | - | - |
| **micro** | 137 | 100.0 | 100.0 | 100.0 | - | - | - | 96.6 |

## Per language

| Lang | Ref fully correct % | ASR-clean fully correct % | ASR 5 dB fully correct % | Ref F1 | ASR-clean F1 | WER % | CER % | ID digits kept in transcript % |
|---|---|---|---|---|---|---|---|---|
| hi | 100.0 | - | - | 100.0 | - | - | - | - (n=0) |
| en | 100.0 | - | - | 100.0 | - | - | - | - (n=0) |
| bn | 100.0 | - | - | 100.0 | - | - | - | - (n=0) |
| ta | 100.0 | - | - | 100.0 | - | - | - | - (n=0) |
| te | 100.0 | - | - | 100.0 | - | - | - | - (n=0) |
| mr | 100.0 | - | - | 100.0 | - | - | - | - (n=0) |
| kn | 100.0 | - | - | 100.0 | - | - | - | - (n=0) |

Per-language, per-field F1 (reference text / ASR clean):

| Lang | amount | time | scamType | bank | paymentApp | utr | suspectUpi | suspectPhone | suspectAccount |
|---|---|---|---|---|---|---|---|---|---|
| hi | 100.0 / - | 100.0 / - | 100.0 / - | 100.0 / - | 100.0 / - |  |  | 100.0 / - |  |
| en | 100.0 / - | 100.0 / - | 100.0 / - | 100.0 / - | 100.0 / - |  | 100.0 / - |  |  |
| bn | 100.0 / - | 100.0 / - | 100.0 / - | 100.0 / - | 100.0 / - |  |  | 100.0 / - |  |
| ta | 100.0 / - | 100.0 / - | 100.0 / - | 100.0 / - | 100.0 / - |  |  |  |  |
| te | 100.0 / - | 100.0 / - | 100.0 / - | 100.0 / - | 100.0 / - |  |  | 100.0 / - |  |
| mr | 100.0 / - | 100.0 / - | 100.0 / - | 100.0 / - | 100.0 / - |  |  |  |  |
| kn | 100.0 / - | 100.0 / - | 100.0 / - | 100.0 / - | 100.0 / - |  |  |  |  |

## Noise, voice, speaking rate

| Condition | Runs | Fully correct % | Field F1 | WER % | CER % |
|---|---|---|---|---|---|
| clean | 12 | 83.3 | 97.3 | 13.2 | 3.3 |
| fast null dB | 3 | 33.3 | 85.7 | 23.9 | 7.3 |
| phone8k null dB | 3 | 100.0 | 100.0 | 8.9 | 0.9 |
| pink10 10 dB | 3 | 66.7 | 93.3 | 23.9 | 2.8 |
| slow null dB | 3 | 100.0 | 100.0 | 13.3 | 1.3 |

| SNR (clean = all base clips) | Runs | Fully correct % | Field F1 | WER % |
|---|---|---|---|---|
| clean | 21 | 81.0 | 97.0 | 14.2 |
| 10 dB | 3 | 66.7 | 93.3 | 23.9 |

| Voice (clean, normal rate) | Runs | Fully correct % | Field F1 | WER % | CER % |
|---|---|---|---|---|---|

| Rate (clean) | Runs | Fully correct % | Field F1 | WER % |
|---|---|---|---|---|
| +0% | 12 | 83.3 | 97.3 | 13.2 |

## By utterance kind (ASR clean vs reference)

| Kind | Runs | Ref fully correct % | ASR fully correct % | ASR field F1 |
|---|---|---|---|---|

## Where the errors come from

Every field that is wrong, missing or spurious on an ASR transcript is put in one bucket:
- **extractor**: the extractor also fails on the clean reference text (fix in extract.ts, no ASR involved).
- **extractor_form**: the reference passes and the transcript still carries the value (digits present, UPI letters present, or every reference word the extractor relies on survives) but in a form extract.ts does not parse: script switch, digits instead of words, spacing, punctuation. Fixable in extract.ts.
- **asr**: the recogniser lost or changed the words carrying the value. Fixable only with ASR changes (prompting/hotwords, model) or confirmation UX.

| Scope | Field errors | asr | extractor_form | extractor | ...of which ASR also lost the value |
|---|---|---|---|---|---|
| all forced-language runs | 5 | 4 (80%) | 1 (20%) | 0 (0%) | 0 |
| clean | 4 | 4 (100%) | 0 (0%) | 0 (0%) | 0 |
| 10 dB | 1 | 0 (0%) | 1 (100%) | 0 (0%) | 0 |

| Field | Errors | asr | extractor_form | extractor |
|---|---|---|---|---|
| bank | 2 | 2 | 0 | 0 |
| suspectPhone | 2 | 2 | 0 | 0 |
| scamType | 1 | 0 | 1 | 0 |

| Lang | Errors | asr | extractor_form | extractor |
|---|---|---|---|---|
| te | 5 | 4 | 1 | 0 |

## Biggest failure clusters (field x language x cause)

| # | Field | Lang | Cause | Outcome | Runs broken | Cases |
|---|---|---|---|---|---|---|
| 1 | bank | te | asr | fn | 2 | d5te-02 |
| 2 | suspectPhone | te | asr | fn | 2 | d5te-04 |
| 3 | scamType | te | extractor_form | fn | 1 | d5te-06 |

## Worst 40 failures

Ranked by the share of a case's ASR runs (all voices, noise, rates) that are not fully correct, at most 6 per language. Transcript shown is one failing run (clean run first where possible).

### 1. d5te-02 (story) - fails 50% of 4 runs

- Reference: టెలిగ్రామ్ లో టాస్క్ ఇచ్చి ఇన్వెస్ట్ చేయమన్నారు, నేను హెచ్డీఎఫ్సీ అకౌంట్ నుండి రెండు లక్షల యాభై వేలు పెట్టాను
- Transcript (`d5te-02__ShrutiDev5__r0__te`): టెలిగ్రామ్లో టాస్క్ ఇచ్చి ఇన్వెస్ట్ చేయమన్నారు నేను అకౌంట్ నుండి రెండు లక్షల యాభై వేలు పెట్టాను

| Field | Outcome | Expected | Got (ASR) | Got (reference) | Diagnosis |
|---|---|---|---|---|---|
| bank | fn | HDFC Bank | - | HDFC Bank | **asr**: ASR lost/changed: హెచ్డీఎఫ్సీ |

### 2. d5te-04 (story) - fails 50% of 4 runs

- Reference: కేవైసీ అప్డేట్ అని కాల్ వచ్చిన నంబర్ ఎనిమిది ఏడు ఆరు సున్నా ఒకటి రెండు మూడు నాలుగు ఐదు ఆరు
- Transcript (`d5te-04__MohanDev5__r0__te`): కేవైసీ అప్‌డేట్‌ అని కాల్ వచ్చిన నంబర్ ఎనిమిది ఏడు ఆరుస్తున్న ఒకటి రెండు మూడు నాలుగు ఐదు ఆరు

| Field | Outcome | Expected | Got (ASR) | Got (reference) | Diagnosis |
|---|---|---|---|---|---|
| suspectPhone | fn | 8760123456 | - | 8760123456 | **asr**: value not in the transcript |

### 3. d5te-06 (story) - fails 25% of 4 runs

- Reference: పొరపాటున డబ్బు పంపాను అని చెప్పి గూగుల్ పే లో రెండు వేల ఏడు వందల రూపాయలు వెనక్కి తీసుకున్నాడు
- Transcript (`d5te-06__MohanDev5__r0__pink10__te`): కొరపాటున డబ్బు పంపాను అని చెప్పి గూగుల్ పే లో రెండు వేల ఏడు వందల రూపాయలు వెనక్కి తీసుకున్నాడు

| Field | Outcome | Expected | Got (ASR) | Got (reference) | Diagnosis |
|---|---|---|---|---|---|
| scamType | fn | wrong_transfer | - | wrong_transfer | **extractor_form**: near-spelling variant of: పొరపాటున |
