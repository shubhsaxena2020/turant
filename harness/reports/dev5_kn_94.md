# Turant pipeline eval: dev5_kn_94

Generated 2026-11-30T15:11:43.860Z. Extractor: `..\prototype\src\lib\extract.ts`. 42 cases, 24 ASR transcripts scored.
Speech: edge-tts Indian neural voices (2 per language, 3 for en) -> 16 kHz mono -> optional synthetic noise -> local Whisper large-v3-turbo (int8, OpenVINO) with the language token forced -> `extractFields` / `interpret` / `parseCorrection`. Fixed clock: Sat Nov 21 2026 12:00:00 GMT+0530 (India Standard Time).

## Headline

| Input | Runs | Case fully correct % | Unambiguous-only % | Field P | Field R | Field F1 | WER % | CER % |
|---|---|---|---|---|---|---|---|---|
| Reference text (perfect ASR) | 42 | 100.0 | 100.0 | 100.0 | 100.0 | 100.0 | - | - |
| ASR clean, normal rate | 0 | - | - | - | - | - | - | - |
| ASR noise 15 dB | 0 | - | - | - | - | - | - | - |
| ASR noise 5 dB | 0 | - | - | - | - | - | - | - |
| ASR rate -15% / +15% | 0 | - | - | - | - | - | - | - |
| ASR all (forced language) | 24 | 62.5 | 62.5 | 97.3 | 88.8 | 92.8 | 28.7 | 7.4 |

**Ceiling for extract.ts work alone** (every `extractor` and `extractor_form` error below fixed, ASR unchanged): -% of clean runs and 62.5% of all runs fully correct. Per language (clean): hi -%, en -%, bn -%, ta -%, te -%, mr -%, kn -%. The rest needs ASR changes.

"Case fully correct": every expected field right and nothing spurious. Field P/R/F1 are micro-averaged over all fields (a wrong value counts as both a false positive and a false negative). WER/CER are against the native-script reference after light normalisation; Whisper's choice of digits vs number words and Latin vs native script inflates them, so read WER as relative, not absolute.

## Per field

| Field | Support | Ref P | Ref R | Ref F1 | ASR-clean P | ASR-clean R | ASR-clean F1 | ASR-all F1 |
|---|---|---|---|---|---|---|---|---|
| amount | 39 | 100.0 | 100.0 | 100.0 | - | - | - | 89.4 |
| time | 22 | 100.0 | 100.0 | 100.0 | - | - | - | 100.0 |
| scamType | 34 | 100.0 | 100.0 | 100.0 | - | - | - | 100.0 |
| bank | 21 | 100.0 | 100.0 | 100.0 | - | - | - | 90.9 |
| paymentApp | 17 | 100.0 | 100.0 | 100.0 | - | - | - | 80.0 |
| utr | 0 | - | - | - | - | - | - | - |
| suspectUpi | 1 | 100.0 | 100.0 | 100.0 | - | - | - | - |
| suspectPhone | 3 | 100.0 | 100.0 | 100.0 | - | - | - | - |
| suspectAccount | 0 | - | - | - | - | - | - | - |
| intent | 0 | - | - | - | - | - | - | - |
| **micro** | 137 | 100.0 | 100.0 | 100.0 | - | - | - | 92.8 |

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
| clean | 12 | 83.3 | 96.2 | 25.9 | 6.1 |
| fast null dB | 3 | 33.3 | 82.4 | 34.1 | 7.6 |
| phone8k null dB | 3 | 100.0 | 100.0 | 25.0 | 7.5 |
| pink10 10 dB | 3 | 0.0 | 80.0 | 41.5 | 13.4 |
| slow null dB | 3 | 33.3 | 90.0 | 25.0 | 6.0 |

| SNR (clean = all base clips) | Runs | Fully correct % | Field F1 | WER % |
|---|---|---|---|---|
| clean | 21 | 71.4 | 94.2 | 26.9 |
| 10 dB | 3 | 0.0 | 80.0 | 41.5 |

| Voice (clean, normal rate) | Runs | Fully correct % | Field F1 | WER % | CER % |
|---|---|---|---|---|---|

| Rate (clean) | Runs | Fully correct % | Field F1 | WER % |
|---|---|---|---|---|
| +0% | 12 | 83.3 | 96.2 | 25.9 |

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
| all forced-language runs | 9 | 9 (100%) | 0 (0%) | 0 (0%) | 0 |
| 10 dB | 3 | 3 (100%) | 0 (0%) | 0 (0%) | 0 |
| clean | 6 | 6 (100%) | 0 (0%) | 0 (0%) | 0 |

| Field | Errors | asr | extractor_form | extractor |
|---|---|---|---|---|
| paymentApp | 4 | 4 | 0 | 0 |
| amount | 3 | 3 | 0 | 0 |
| bank | 2 | 2 | 0 | 0 |

| Lang | Errors | asr | extractor_form | extractor |
|---|---|---|---|---|
| kn | 9 | 9 | 0 | 0 |

## Biggest failure clusters (field x language x cause)

| # | Field | Lang | Cause | Outcome | Runs broken | Cases |
|---|---|---|---|---|---|---|
| 1 | paymentApp | kn | asr | fn | 4 | d5kn-05 d5kn-06 |
| 2 | bank | kn | asr | fn | 2 | d5kn-02 d5kn-03 |
| 3 | amount | kn | asr | wrong | 2 | d5kn-04 |
| 4 | amount | kn | asr | fn | 1 | d5kn-04 |

## Worst 40 failures

Ranked by the share of a case's ASR runs (all voices, noise, rates) that are not fully correct, at most 6 per language. Transcript shown is one failing run (clean run first where possible).

### 1. d5kn-04 (story) - fails 75% of 4 runs

- Reference: ಓಟಿಪಿ ಹೇಳಿದ ತಕ್ಷಣ ಆಕ್ಸಿಸ್ ಬ್ಯಾಂಕ್ ನಿಂದ ಎಂಟು ಸಾವಿರದ ಇನ್ನೂರು ರೂಪಾಯಿ ಡೆಬಿಟ್ ಆಯಿತು
- Transcript (`d5kn-04__SapnaDev5__r0__pink10__kn`): ಓಟಿಪಿ ಹೇಳಿದ ತಕ್ಷಣ ಅಕ್ಸಿಸ್ ಬ್ಯಾಂಕ್ನಿಂದ ಎಂಟು ಸಾವಿರದ ಇನ್ನೂ ಏರೂಪಾಯಿ ವೆಬಿನಾಯಿತು

| Field | Outcome | Expected | Got (ASR) | Got (reference) | Diagnosis |
|---|---|---|---|---|---|
| amount | fn | 8200 | - | 8200 | **asr**: value not in the transcript |

### 2. d5kn-05 (story) - fails 50% of 4 runs

- Reference: ಎರಡು ಗಂಟೆ ಹಿಂದೆ ಕ್ಯೂಆರ್ ಕೋಡ್ ಸ್ಕ್ಯಾನ್ ಮಾಡಿದೆ, ಫೋನ್ ಪೇ ಮೂಲಕ ಆರು ಸಾವಿರ ರೂಪಾಯಿ ಹೋಯಿತು
- Transcript (`d5kn-05__GaganDev5__r0__kn`): ಎರಡು ಗಂಟೆ ಹಿಂದೆ ಕ್ಯುಆರ್ ಕೋರ್ಟ್ ಸ್ಕ್ಯಾನ್ ಮಾಡಿದೆ ಫೋನ್ ಮೂಲಕ ಆರು ಸಾವಿರ ರೂಪಾಯಿ ಹೋಯಿತು

| Field | Outcome | Expected | Got (ASR) | Got (reference) | Diagnosis |
|---|---|---|---|---|---|
| paymentApp | fn | PhonePe | - | PhonePe | **asr**: ASR lost/changed: ಪೇ |

### 3. d5kn-06 (story) - fails 50% of 4 runs

- Reference: ತಪ್ಪಾಗಿ ಹಣ ಕಳುಹಿಸಿದೆ ಎಂದು ಹೇಳಿ ಪೇಟಿಎಂ ನಲ್ಲಿ ನಾಲ್ಕು ಸಾವಿರದ ಐನೂರು ರೂಪಾಯಿ ವಾಪಸ್ ತೆಗೆದುಕೊಂಡ
- Transcript (`d5kn-06__SapnaDev5__r0__fast__kn`): ತಪ್ಪಾಗಿ ಹಣ ಕಳುಹಿಸಿದೆ ಎಂದು ಹೇಳಿಯಂನಲ್ಲಿ ನಾಲ್ಕು ಸಾವಿರದ ಅಯ್ದು ನೂರು ರೂಪಾಯಿ ವಾಪಸ್ ತೆಗೆದುಕೊಂಡ

| Field | Outcome | Expected | Got (ASR) | Got (reference) | Diagnosis |
|---|---|---|---|---|---|
| paymentApp | fn | Paytm | - | Paytm | **asr**: ASR lost/changed: ಪೇಟಿಎಂ |

### 4. d5kn-02 (story) - fails 25% of 4 runs

- Reference: ಟೆಲಿಗ್ರಾಮ್ ನಲ್ಲಿ ಟಾಸ್ಕ್ ಕೊಟ್ಟು ಹೂಡಿಕೆ ಮಾಡಲು ಹೇಳಿದರು, ನಾನು ಎಸ್ಬಿಐ ಖಾತೆಯಿಂದ ಮೂರು ಲಕ್ಷ ಇಪ್ಪತ್ತು ಸಾವಿರ ರೂಪಾಯಿ ಹಾಕಿದೆ
- Transcript (`d5kn-02__GaganDev5__r0__pink10__kn`): ಫಿಲಿಗ್ರಾಂನಲ್ಲಿ ಟಾಸ್ ಒಟ್ಟು ಹೂಡಿಕೆ ಮಾಡಲು ಹೇಳಿದರು ನಾನು ಇಸ್ಕ್ರಿಕಾಟ್ಗಳಿಂದ ಮೂರು ಲಕ್ಷ ಇಪ್ಪತ್ತು ಸಾವಿರ ರೂಪಾಯಿ ಹಾಕಿದೆ

| Field | Outcome | Expected | Got (ASR) | Got (reference) | Diagnosis |
|---|---|---|---|---|---|
| bank | fn | State Bank of India (SBI) | - | State Bank of India (SBI) | **asr**: ASR lost/changed: ಎಸ್ಬಿಐ |

### 5. d5kn-03 (story) - fails 25% of 4 runs

- Reference: ನಿನ್ನೆ ಸಂಜೆ ಏಳು ಗಂಟೆಗೆ ಕಸ್ಟಮರ್ ಕೇರ್ ಎಂದು ಕರೆ ಬಂತು, ಐಸಿಐಸಿಐ ಬ್ಯಾಂಕ್ ನಿಂದ ಹದಿನಾರು ಸಾವಿರ ರೂಪಾಯಿ ಹೋಯಿತು
- Transcript (`d5kn-03__SapnaDev5__r0__slow__kn`): ನಿನ್ನೆ ಸಂಜೆ ಏಳು ಗಂಟೆಗೆ ಕಸ್ಟಮರ್ ಕೇರ್ ಎಂದು ಕರೆ ಬಂತು ಐಸಿಎಸ್ಎ ಬ್ಯಾಂಕ್ನಿಂದ ಹದಿನಾರು ಸಾವಿರ ರೂಪಾಯಿ ಹೋಯಿತು

| Field | Outcome | Expected | Got (ASR) | Got (reference) | Diagnosis |
|---|---|---|---|---|---|
| bank | fn | ICICI Bank | - | ICICI Bank | **asr**: ASR lost/changed: ಐಸಿಐಸಿಐ |
