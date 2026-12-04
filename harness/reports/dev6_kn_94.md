# Turant pipeline eval: dev6_kn_94

Generated 2026-11-30T15:16:14.748Z. Extractor: `..\prototype\src\lib\extract.ts`. 42 cases, 24 ASR transcripts scored.
Speech: edge-tts Indian neural voices (2 per language, 3 for en) -> 16 kHz mono -> optional synthetic noise -> local Whisper large-v3-turbo (int8, OpenVINO) with the language token forced -> `extractFields` / `interpret` / `parseCorrection`. Fixed clock: Sat Nov 21 2026 12:00:00 GMT+0530 (India Standard Time).

## Headline

| Input | Runs | Case fully correct % | Unambiguous-only % | Field P | Field R | Field F1 | WER % | CER % |
|---|---|---|---|---|---|---|---|---|
| Reference text (perfect ASR) | 42 | 100.0 | 100.0 | 100.0 | 100.0 | 100.0 | - | - |
| ASR clean, normal rate | 0 | - | - | - | - | - | - | - |
| ASR noise 15 dB | 0 | - | - | - | - | - | - | - |
| ASR noise 5 dB | 0 | - | - | - | - | - | - | - |
| ASR rate -15% / +15% | 0 | - | - | - | - | - | - | - |
| ASR all (forced language) | 24 | 58.3 | 58.3 | 97.1 | 82.5 | 89.2 | 35.0 | 14.5 |

**Ceiling for extract.ts work alone** (every `extractor` and `extractor_form` error below fixed, ASR unchanged): -% of clean runs and 62.5% of all runs fully correct. Per language (clean): hi -%, en -%, bn -%, ta -%, te -%, mr -%, kn -%. The rest needs ASR changes.

"Case fully correct": every expected field right and nothing spurious. Field P/R/F1 are micro-averaged over all fields (a wrong value counts as both a false positive and a false negative). WER/CER are against the native-script reference after light normalisation; Whisper's choice of digits vs number words and Latin vs native script inflates them, so read WER as relative, not absolute.

## Per field

| Field | Support | Ref P | Ref R | Ref F1 | ASR-clean P | ASR-clean R | ASR-clean F1 | ASR-all F1 |
|---|---|---|---|---|---|---|---|---|
| amount | 42 | 100.0 | 100.0 | 100.0 | - | - | - | 79.1 |
| time | 28 | 100.0 | 100.0 | 100.0 | - | - | - | 93.3 |
| scamType | 35 | 100.0 | 100.0 | 100.0 | - | - | - | 97.4 |
| bank | 14 | 100.0 | 100.0 | 100.0 | - | - | - | 100.0 |
| paymentApp | 14 | 100.0 | 100.0 | 100.0 | - | - | - | 85.7 |
| utr | 7 | 100.0 | 100.0 | 100.0 | - | - | - | 66.7 |
| suspectUpi | 0 | - | - | - | - | - | - | - |
| suspectPhone | 0 | - | - | - | - | - | - | - |
| suspectAccount | 0 | - | - | - | - | - | - | - |
| intent | 0 | - | - | - | - | - | - | - |
| **micro** | 140 | 100.0 | 100.0 | 100.0 | - | - | - | 89.2 |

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
| hi | 100.0 / - | 100.0 / - | 100.0 / - | 100.0 / - | 100.0 / - | 100.0 / - |  |  |  |
| en | 100.0 / - | 100.0 / - | 100.0 / - | 100.0 / - | 100.0 / - | 100.0 / - |  |  |  |
| bn | 100.0 / - | 100.0 / - | 100.0 / - | 100.0 / - | 100.0 / - | 100.0 / - |  |  |  |
| ta | 100.0 / - | 100.0 / - | 100.0 / - | 100.0 / - | 100.0 / - | 100.0 / - |  |  |  |
| te | 100.0 / - | 100.0 / - | 100.0 / - | 100.0 / - | 100.0 / - | 100.0 / - |  |  |  |
| mr | 100.0 / - | 100.0 / - | 100.0 / - | 100.0 / - | 100.0 / - | 100.0 / - |  |  |  |
| kn | 100.0 / - | 100.0 / - | 100.0 / - | 100.0 / - | 100.0 / - | 100.0 / - |  |  |  |

## Noise, voice, speaking rate

| Condition | Runs | Fully correct % | Field F1 | WER % | CER % |
|---|---|---|---|---|---|
| clean | 12 | 66.7 | 90.7 | 34.6 | 13.5 |
| fast null dB | 3 | 66.7 | 95.2 | 30.9 | 11.4 |
| phone8k null dB | 3 | 66.7 | 80.0 | 43.1 | 25.8 |
| pink10 10 dB | 3 | 0.0 | 80.0 | 38.2 | 17.6 |
| slow null dB | 3 | 66.7 | 94.1 | 29.2 | 7.0 |

| SNR (clean = all base clips) | Runs | Fully correct % | Field F1 | WER % |
|---|---|---|---|---|
| clean | 21 | 66.7 | 90.6 | 34.6 |
| 10 dB | 3 | 0.0 | 80.0 | 38.2 |

| Voice (clean, normal rate) | Runs | Fully correct % | Field F1 | WER % | CER % |
|---|---|---|---|---|---|

| Rate (clean) | Runs | Fully correct % | Field F1 | WER % |
|---|---|---|---|---|
| +0% | 12 | 66.7 | 90.7 | 34.6 |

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
| all forced-language runs | 14 | 13 (93%) | 1 (7%) | 0 (0%) | 0 |
| clean | 11 | 11 (100%) | 0 (0%) | 0 (0%) | 0 |
| 10 dB | 3 | 2 (67%) | 1 (33%) | 0 (0%) | 0 |

| Field | Errors | asr | extractor_form | extractor |
|---|---|---|---|---|
| amount | 7 | 6 | 1 | 0 |
| time | 2 | 2 | 0 | 0 |
| paymentApp | 2 | 2 | 0 | 0 |
| utr | 2 | 2 | 0 | 0 |
| scamType | 1 | 1 | 0 | 0 |

| Lang | Errors | asr | extractor_form | extractor |
|---|---|---|---|---|
| kn | 14 | 13 | 1 | 0 |

## Biggest failure clusters (field x language x cause)

| # | Field | Lang | Cause | Outcome | Runs broken | Cases |
|---|---|---|---|---|---|---|
| 1 | amount | kn | asr | fn | 4 | d6kn-01 d6kn-02 d6kn-03 |
| 2 | amount | kn | asr | wrong | 2 | d6kn-02 d6kn-03 |
| 3 | time | kn | asr | fn | 2 | d6kn-03 |
| 4 | paymentApp | kn | asr | fn | 2 | d6kn-03 |
| 5 | utr | kn | asr | fn | 2 | d6kn-05 |
| 6 | amount | kn | extractor_form | fn | 1 | d6kn-04 |
| 7 | scamType | kn | asr | fn | 1 | d6kn-06 |

## Worst 40 failures

Ranked by the share of a case's ASR runs (all voices, noise, rates) that are not fully correct, at most 6 per language. Transcript shown is one failing run (clean run first where possible).

### 1. d6kn-03 (story) - fails 75% of 4 runs

- Reference: ಊಟದ ಆರ್ಡರ್ ರಿಫಂಡ್ ಬರಲಿಲ್ಲ, ಗೂಗಲ್ ನಲ್ಲಿ ಕಸ್ಟಮರ್ ಕೇರ್ ನಂಬರ್ ಹುಡುಕಿ ಕರೆ ಮಾಡಿದೆ, ಅವರು ಒಂದು ಆಪ್ ಹಾಕಿಸಿದರು, ಅರ್ಧ ಗಂಟೆ ಹಿಂದೆ ಪೇಟಿಎಂ ಮೂಲಕ ಹದಿನಾಲ್ಕು ಸಾವಿರದ ಒಂಬೈನೂರ ತೊಂಬತ್ತೊಂಬತ್ತು ರೂಪಾಯಿ ಹೋಯಿತು
- Transcript (`d6kn-03__VivienneDev6__r0__kn`): ಊಟದ ಆರ್ಡರ್ ಬರಲಿಲ್ಲ ಗೂಗಲ್ನಲ್ಲಿ ಕಷ್ಟಮರ್ಕೆಯರ್ ನಂಬರ್ ಹುಡುಕಿ ಕರೆ ಮಾಡಿದೆ ಅವರು ಒಂದು ಆಪಾಕಿಸಿದರು ಅರ್ಧಗಂಟೆ ಹಿಂದೆ ಪೇಟೆ ಮೂಲಕ ಹದಿನಾಲ್ಕು ಸಾವಿರದ ಒಂಬೈನೂರ ತೊಂಬತ್ತು ರೂಪಾಯಿಯಿತು

| Field | Outcome | Expected | Got (ASR) | Got (reference) | Diagnosis |
|---|---|---|---|---|---|
| amount | wrong | 14999 | 14990 | 14999 | **asr**: value not in the transcript |

### 2. d6kn-02 (story) - fails 50% of 4 runs

- Reference: ವಾಟ್ಸಾಪ್ ನಲ್ಲಿ ವೀಡಿಯೋ ಲೈಕ್ ಮಾಡುವ ಪಾರ್ಟ್ ಟೈಮ್ ಕೆಲಸ ಕೊಟ್ಟರು, ನಂತರ ಹಣ ಕಟ್ಟಲು ಹೇಳಿದರು, ನನ್ನ ಬ್ಯಾಂಕ್ ಆಫ್ ಬರೋಡಾ ಖಾತೆಯಿಂದ ಅರವತ್ತೆರಡು ಸಾವಿರ ರೂಪಾಯಿ ಹೋಯಿತು
- Transcript (`d6kn-02__VivienneDev6__r0__fast__kn`): ವಾಟ್ಸಪ್ನಲ್ಲಿ ವಿಡಿಯೋ ಲೈಕ್ ಮಾಡುವ ಪಾರ್ಟೈಮ್ ಕೆಲಸಕೂಟರು ನಂತರ ಹಣ ಕಟ್ಟಲು ಹೇಳಿದರು ನನ್ನ ಬ್ಯಾಂಕ್ ಆಫ್ ಬರೋಡಾ ಖಾತೆಯಿಂದ ರೂಪಾಯಿ

| Field | Outcome | Expected | Got (ASR) | Got (reference) | Diagnosis |
|---|---|---|---|---|---|
| amount | fn | 62000 | - | 62000 | **asr**: value not in the transcript |

### 3. d6kn-05 (story) - fails 50% of 4 runs

- Reference: ಟ್ರಾನ್ಸಾಕ್ಷನ್ ಐಡಿ ಮೂರು ಒಂದು ನಾಲ್ಕು ಒಂದು ಐದು ಒಂಬತ್ತು ಎರಡು ಆರು ಐದು ಮೂರು ಐದು ಎಂಟು, ಮೊತ್ತ ಎರಡು ಸಾವಿರದ ಮುನ್ನೂರು ರೂಪಾಯಿ
- Transcript (`d6kn-05__RemyDev6__r0__kn`): ಟ್ರಾನ್ಸ್ ಆಕ್ಷನ್ ಐಡಿ ಮೂರು ಒಂದು ನಾಲ್ಕು ಒಂದು ಐವತ್ತೊಂಬತ್ತು ಎರಡು ಆರು ಐವತ್ತೊಂದು ಎಂಟು ಮೊತ್ತ ಎರಡು ಸಾವಿರದ ಮೂರು ನೂರು ರೂಪಾಯಿ

| Field | Outcome | Expected | Got (ASR) | Got (reference) | Diagnosis |
|---|---|---|---|---|---|
| utr | fn | 314159265358 | - | 314159265358 | **asr**: value not in the transcript |

### 4. d6kn-01 (story) - fails 25% of 4 runs

- Reference: ನಾನು ಹಳೆಯ ಸೋಫಾ ಆನ್ಲೈನ್ ನಲ್ಲಿ ಮಾರುತ್ತಿದ್ದೆ, ಖರೀದಿದಾರ ಹಣ ಕಳುಹಿಸಲು ಕ್ಯೂಆರ್ ಕೋಡ್ ಕಳುಹಿಸಿದ, ಸ್ಕ್ಯಾನ್ ಮಾಡಿದ ತಕ್ಷಣ ಮೊನ್ನೆ ಮಧ್ಯಾಹ್ನ ನನ್ನ ಖಾತೆಯಿಂದ ಎಂಟು ಸಾವಿರದ ಏಳು ನೂರ ಐವತ್ತು ರೂಪಾಯಿ ಹೋಯಿತು
- Transcript (`d6kn-01__RemyDev6__r0__kn`): ನಾನು ಹಳೆಯ ಸೋಫಾ ಆನ್ಲೈನ್ನಲ್ಲಿ ಮಾಡುತ್ತಿದ್ದೆ ಖರೀದಿದಾರ ಹಣ ಕಳುಹಿಸಲು ಕ್ಯೂಆರ್ ಕೊಡ್ಕಳು ಸ್ಕ್ಯಾನ್ ಮಾಡಿದ ತಕ್ಷಣ ಮೊನ್ನೆ ಮದ್ಯಾಹ್ನ ಖಾತೆಯಿಂದ ಎಂಟು ಸಾವಿರದ ಏಳುನೂರು

| Field | Outcome | Expected | Got (ASR) | Got (reference) | Diagnosis |
|---|---|---|---|---|---|
| amount | fn | 8750 | - | 8750 | **asr**: value not in the transcript |

### 5. d6kn-04 (story) - fails 25% of 4 runs

- Reference: ಒಬ್ಬ ಮಹಿಳೆ ಕರೆ ಮಾಡಿ ತಪ್ಪಾಗಿ ನನ್ನ ಫೋನ್ ಪೇ ಗೆ ಐದು ಸಾವಿರ ರೂಪಾಯಿ ಕಳುಹಿಸಿದೆ ಎಂದು ಹೇಳಿದರು, ನಾನು ನಿನ್ನೆ ಬೆಳಿಗ್ಗೆ ಹತ್ತು ಗಂಟೆಗೆ ವಾಪಸ್ ಕಳುಹಿಸಿದೆ
- Transcript (`d6kn-04__VivienneDev6__r0__pink10__kn`): ಒಬ್ಬ ಮಹಿಳೆ ಕರೆ ಮಾಡಿ ತಪ್ಪಾಗಿ ನನ್ನ ಫೋನ್ಪೇಗೆ ಐದು ಸಾವಿರದ ಕೊಳ್ಳಲಿದೆ ಎಂದು ಅವರು ನಾನು ನಿನ್ನೆ ಬೆಳಿಗ್ಗೆ ಹತ್ತು ಗಂಟೆಗೆ ವಾಪಸ್ ಕಳಿಸಿದೆ

| Field | Outcome | Expected | Got (ASR) | Got (reference) | Diagnosis |
|---|---|---|---|---|---|
| amount | fn | 5000 | - | 5000 | **extractor_form**: value is in the transcript but not parsed |

### 6. d6kn-06 (story) - fails 25% of 4 runs

- Reference: ನನ್ನ ಕ್ರೆಡಿಟ್ ಕಾರ್ಡ್ ಪಾಯಿಂಟ್ಸ್ ಮುಗಿಯುತ್ತವೆ ಎಂದು ಒಬ್ಬರು ಹೇಳಿದರು, ನಾನು ಓಟಿಪಿ ಹೇಳಿದೆ, ಮೂರು ದಿನಗಳ ಹಿಂದೆ ನನ್ನ ಕೋಟಕ್ ಕಾರ್ಡ್ ನಿಂದ ಒಂದು ಲಕ್ಷ ಹದಿನೈದು ಸಾವಿರ ರೂಪಾಯಿ ಹೋಯಿತು
- Transcript (`d6kn-06__RemyDev6__r0__pink10__kn`): ನನ್ನ ಕೆಡಿಕೆ ಕಾರ್ಪಾಯಿನ್ಸ್ ಮುಗಿಯುತ್ತದೆ ಒಬ್ಬರು ಹೇಳಿದರು ನಾನು ಓಟಿ ಹೇಳಿದೆ ಮೂರು ದಿನಗಳ ಹಿಂದೆ ನನ್ನ ಕೋಟಕ ಕಾಣಿನಿಂದ ಒಂದು ಲಕ್ಷ ಹದಿನೈದು ಸಾವಿರ ರೂಪಾಯಿ ಹೊಯ್ತು

| Field | Outcome | Expected | Got (ASR) | Got (reference) | Diagnosis |
|---|---|---|---|---|---|
| scamType | fn | otp_shared | - | otp_shared | **asr**: ASR lost/changed: ಓಟಿಪಿ |
