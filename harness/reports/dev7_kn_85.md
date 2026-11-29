# Turant pipeline eval: dev7_kn_85

Generated 2026-11-29T19:23:26.440Z. Extractor: `..\prototype\src\lib\extract.ts`. 42 cases, 24 ASR transcripts scored.
Speech: edge-tts Indian neural voices (2 per language, 3 for en) -> 16 kHz mono -> optional synthetic noise -> local Whisper large-v3-turbo (int8, OpenVINO) with the language token forced -> `extractFields` / `interpret` / `parseCorrection`. Fixed clock: Sat Nov 21 2026 12:00:00 GMT+0530 (India Standard Time).

## Headline

| Input | Runs | Case fully correct % | Unambiguous-only % | Field P | Field R | Field F1 | WER % | CER % |
|---|---|---|---|---|---|---|---|---|
| Reference text (perfect ASR) | 42 | 85.7 | 85.7 | 100.0 | 95.9 | 97.9 | - | - |
| ASR clean, normal rate | 0 | - | - | - | - | - | - | - |
| ASR noise 15 dB | 0 | - | - | - | - | - | - | - |
| ASR noise 5 dB | 0 | - | - | - | - | - | - | - |
| ASR rate -15% / +15% | 0 | - | - | - | - | - | - | - |
| ASR all (forced language) | 24 | 25.0 | 25.0 | 96.9 | 73.8 | 83.8 | 25.7 | 6.9 |

**Ceiling for extract.ts work alone** (every `extractor` and `extractor_form` error below fixed, ASR unchanged): -% of clean runs and 58.3% of all runs fully correct. Per language (clean): hi -%, en -%, bn -%, ta -%, te -%, mr -%, kn -%. The rest needs ASR changes.

"Case fully correct": every expected field right and nothing spurious. Field P/R/F1 are micro-averaged over all fields (a wrong value counts as both a false positive and a false negative). WER/CER are against the native-script reference after light normalisation; Whisper's choice of digits vs number words and Latin vs native script inflates them, so read WER as relative, not absolute.

## Per field

| Field | Support | Ref P | Ref R | Ref F1 | ASR-clean P | ASR-clean R | ASR-clean F1 | ASR-all F1 |
|---|---|---|---|---|---|---|---|---|
| amount | 42 | 100.0 | 100.0 | 100.0 | - | - | - | 100.0 |
| time | 21 | 100.0 | 100.0 | 100.0 | - | - | - | 91.7 |
| scamType | 35 | 100.0 | 100.0 | 100.0 | - | - | - | 66.7 |
| bank | 21 | 100.0 | 100.0 | 100.0 | - | - | - | 90.9 |
| paymentApp | 14 | 100.0 | 100.0 | 100.0 | - | - | - | 85.7 |
| utr | 0 | - | - | - | - | - | - | - |
| suspectUpi | 7 | 100.0 | 14.3 | 25.0 | - | - | - | - |
| suspectPhone | 7 | 100.0 | 100.0 | 100.0 | - | - | - | 33.3 |
| suspectAccount | 0 | - | - | - | - | - | - | - |
| intent | 0 | - | - | - | - | - | - | - |
| **micro** | 147 | 100.0 | 95.9 | 97.9 | - | - | - | 83.8 |

## Per language

| Lang | Ref fully correct % | ASR-clean fully correct % | ASR 5 dB fully correct % | Ref F1 | ASR-clean F1 | WER % | CER % | ID digits kept in transcript % |
|---|---|---|---|---|---|---|---|---|
| hi | 83.3 | - | - | 97.6 | - | - | - | - (n=0) |
| en | 100.0 | - | - | 100.0 | - | - | - | - (n=0) |
| bn | 83.3 | - | - | 97.6 | - | - | - | - (n=0) |
| ta | 83.3 | - | - | 97.6 | - | - | - | - (n=0) |
| te | 83.3 | - | - | 97.6 | - | - | - | - (n=0) |
| mr | 83.3 | - | - | 97.6 | - | - | - | - (n=0) |
| kn | 83.3 | - | - | 97.6 | - | - | - | - (n=0) |

Per-language, per-field F1 (reference text / ASR clean):

| Lang | amount | time | scamType | bank | paymentApp | utr | suspectUpi | suspectPhone | suspectAccount |
|---|---|---|---|---|---|---|---|---|---|
| hi | 100.0 / - | 100.0 / - | 100.0 / - | 100.0 / - | 100.0 / - |  | - / - | 100.0 / - |  |
| en | 100.0 / - | 100.0 / - | 100.0 / - | 100.0 / - | 100.0 / - |  | 100.0 / - | 100.0 / - |  |
| bn | 100.0 / - | 100.0 / - | 100.0 / - | 100.0 / - | 100.0 / - |  | - / - | 100.0 / - |  |
| ta | 100.0 / - | 100.0 / - | 100.0 / - | 100.0 / - | 100.0 / - |  | - / - | 100.0 / - |  |
| te | 100.0 / - | 100.0 / - | 100.0 / - | 100.0 / - | 100.0 / - |  | - / - | 100.0 / - |  |
| mr | 100.0 / - | 100.0 / - | 100.0 / - | 100.0 / - | 100.0 / - |  | - / - | 100.0 / - |  |
| kn | 100.0 / - | 100.0 / - | 100.0 / - | 100.0 / - | 100.0 / - |  | - / - | 100.0 / - |  |

## Noise, voice, speaking rate

| Condition | Runs | Fully correct % | Field F1 | WER % | CER % |
|---|---|---|---|---|---|
| clean | 12 | 33.3 | 85.3 | 26.5 | 7.3 |
| fast null dB | 3 | 0.0 | 82.4 | 25.8 | 6.8 |
| phone8k null dB | 3 | 33.3 | 90.0 | 25.7 | 7.1 |
| pink10 10 dB | 3 | 0.0 | 66.7 | 24.2 | 4.5 |
| slow null dB | 3 | 33.3 | 85.7 | 24.3 | 7.8 |

| SNR (clean = all base clips) | Runs | Fully correct % | Field F1 | WER % |
|---|---|---|---|---|
| clean | 21 | 28.6 | 85.7 | 25.9 |
| 10 dB | 3 | 0.0 | 66.7 | 24.2 |

| Voice (clean, normal rate) | Runs | Fully correct % | Field F1 | WER % | CER % |
|---|---|---|---|---|---|

| Rate (clean) | Runs | Fully correct % | Field F1 | WER % |
|---|---|---|---|---|
| +0% | 12 | 33.3 | 85.3 | 26.5 |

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
| all forced-language runs | 22 | 11 (50%) | 7 (32%) | 4 (18%) | 4 |
| clean | 17 | 11 (65%) | 3 (18%) | 3 (18%) | 3 |
| 10 dB | 5 | 0 (0%) | 4 (80%) | 1 (20%) | 1 |

| Field | Errors | asr | extractor_form | extractor |
|---|---|---|---|---|
| scamType | 10 | 5 | 5 | 0 |
| suspectUpi | 4 | 0 | 0 | 4 |
| suspectPhone | 3 | 3 | 0 | 0 |
| paymentApp | 2 | 2 | 0 | 0 |
| bank | 2 | 1 | 1 | 0 |
| time | 1 | 0 | 1 | 0 |

| Lang | Errors | asr | extractor_form | extractor |
|---|---|---|---|---|
| kn | 22 | 11 | 7 | 4 |

## Biggest failure clusters (field x language x cause)

| # | Field | Lang | Cause | Outcome | Runs broken | Cases |
|---|---|---|---|---|---|---|
| 1 | scamType | kn | asr | fn | 5 | d7kn-02 d7kn-05 |
| 2 | scamType | kn | extractor_form | fn | 5 | d7kn-02 d7kn-04 d7kn-06 |
| 3 | suspectUpi | kn | extractor | fn | 4 | d7kn-06 |
| 4 | suspectPhone | kn | asr | fn | 2 | d7kn-03 |
| 5 | paymentApp | kn | asr | fn | 2 | d7kn-03 |
| 6 | suspectPhone | kn | asr | wrong | 1 | d7kn-03 |
| 7 | bank | kn | extractor_form | fn | 1 | d7kn-04 |
| 8 | bank | kn | asr | fn | 1 | d7kn-04 |
| 9 | time | kn | extractor_form | wrong | 1 | d7kn-05 |

## Worst 40 failures

Ranked by the share of a case's ASR runs (all voices, noise, rates) that are not fully correct, at most 6 per language. Transcript shown is one failing run (clean run first where possible).

### 1. d7kn-03 (story) - fails 100% of 4 runs

- Reference: ಕರೆಂಟ್ ಆಫೀಸಿನಿಂದ ಎಂದು ಹೇಳಿ ಒಬ್ಬ ಒಂಬತ್ತು ನಾಲ್ಕು ಐದು ಆರು ಒಂದು ಎರಡು ಮೂರು ಸೊನ್ನೆ ಏಳು ಎಂಟು ನಂಬರಿನಿಂದ ಕರೆ ಮಾಡಿದ, ನಾನು ಫೋನ್ ಪೇ ಮೂಲಕ ಏಳು ಸಾವಿರದ ಇನ್ನೂರು ರೂಪಾಯಿ ಕಳಿಸಿದೆ
- Transcript (`d7kn-03__AvaDev7__r0__kn`): ಕ್ರೆಂಟ್ ಹಾಕಿಸಿನಿಂದ ಎಂದು ಹೇಳಿ ಒಬ್ಬೊಂಬತ್ತು ನಲವತ್ತು ಅರವತ್ತೊಂದು ಎರಡು ಮೂವತ್ತ್ ಎರಡು ಮೂವತ್ತು ಎಂಬರಿನಿಂದ ಕರೆ ಮಾಡಿದ ನಾನು ಫೋನ್ಪೆ ಮೂಲಕ ಏಳು ಸಾವಿರದ ಎರಡು ನೂರು ರೂಪಾಯಿ ಕಳಿಸಿದೆ

| Field | Outcome | Expected | Got (ASR) | Got (reference) | Diagnosis |
|---|---|---|---|---|---|
| suspectPhone | fn | 9456123078 | - | 9456123078 | **asr**: value not in the transcript |

### 2. d7kn-06 (story) - fails 100% of 4 runs, also fails on reference text

- Reference: ಕರೆಂಟ್ ಬಿಲ್ ಕಟ್ಟಲು ಹೆಲ್ಪ್‌ಲೈನ್ ನಂಬರಿಗೆ ಕರೆ ಮಾಡಿದೆ, ಅವರು ಯುಪಿಐ ಐಡಿ ರಾಹುಲ್ ಡಾಟ್ ಬಿಲ್ ಅಟ್ ವೈ ಬಿ ಎಲ್ ಎಂದು ಹೇಳಿದರು, ನಾನು ಮೂರು ಸಾವಿರದ ಆರುನೂರು ರೂಪಾಯಿ ಕಳಿಸಿದೆ
- Transcript (`d7kn-06__AvaDev7__r0__kn`): ಕರೆನ್ ಬಿಲ್ ಕಟ್ಟಲು ಹೆಲ್ಪ್ಲೈನ್ ನಂಬರಿಗೆ ಕರೆ ಮಾಡಿದೆ ಅವರು ಯುಪಿಎ ಐಡಿ ರಾಹುಲ್ಡಾರ್ ಬಿಲ್ ಅಥ್ ವೈಬಿಯಲ್ಲಿ ಎಂದು ಹೇಳಿದರು ನಾನು ಮೂರು ಸಾವಿರದ ಆರುನೂರು ರೂಪಾಯಿ ಕಳಿಸಿದೆ

| Field | Outcome | Expected | Got (ASR) | Got (reference) | Diagnosis |
|---|---|---|---|---|---|
| suspectUpi | fn | rahul.bill@ybl | - | - | **extractor**: fails on the reference text too (fn); ASR also lost the value |

### 3. d7kn-02 (story) - fails 100% of 4 runs

- Reference: ಪ್ಯಾನ್ ಕಾರ್ಡ್ ಅಪ್ಡೇಟ್ ಮಾಡದಿದ್ದರೆ ಖಾತೆ ಬ್ಲಾಕ್ ಆಗುತ್ತದೆ ಎಂದು ಮೆಸೇಜ್ ಬಂತು, ಲಿಂಕ್ ತೆರೆದೆ, ಮೂರು ಗಂಟೆ ಹಿಂದೆ ನನ್ನ ಪಂಜಾಬ್ ನ್ಯಾಷನಲ್ ಬ್ಯಾಂಕ್ ಖಾತೆಯಿಂದ ನಲವತ್ತೆಂಟು ಸಾವಿರ ರೂಪಾಯಿ ಹೋಯಿತು
- Transcript (`d7kn-02__AvaDev7__r0__kn`): ಪ್ಯಾನ್ ಕಾರ್ ಅಪ್ಟೆಂಟ್ ಮಾಡದಿದ್ದರೆ ಖಾತೆ ಬ್ಲಾಕ್ ಆಗುತ್ತದೆ ಎಂದು ಮೆಸೆದ್ ಬಂತು ಲಿಂಕ್ ತರದೆ ಮೂರು ಗಂಟೆ ಹಿಂದೆ ನನ್ನ ಪಂಜಾಬ್ ನ್ಯಾಷನಲ್ ಬ್ಯಾಂಕ್ ಖಾತೆಯಿಂದ ನಲವತ್ತೆಂಟು ಸಾವಿರ ರೂಪಾಯಿ ಹೊಯ್ತು

| Field | Outcome | Expected | Got (ASR) | Got (reference) | Diagnosis |
|---|---|---|---|---|---|
| scamType | fn | fake_kyc | - | fake_kyc | **asr**: ASR lost/changed: ಕಾರ್ಡ್ |

### 4. d7kn-04 (story) - fails 75% of 4 runs

- Reference: ಟೆಲಿಗ್ರಾಮ್ ಟ್ರೇಡಿಂಗ್ ಗ್ರೂಪ್‌ನಲ್ಲಿ ಹಣ ಡಬಲ್ ಮಾಡುತ್ತೇವೆ ಎಂದರು, ನಾನು ನನ್ನ ಎಚ್‌ಡಿಎಫ್‌ಸಿ ಖಾತೆಯಿಂದ ಮೂರು ಲಕ್ಷ ಎಪ್ಪತ್ತೈದು ಸಾವಿರ ರೂಪಾಯಿ ಹಾಕಿದೆ
- Transcript (`d7kn-04__AvaDev7__r0__pink10__kn`): ಟೆಲಿಗ್ರಾಂ ಪ್ರೇಡಿಂಗ್ ರೂಪ್ನಲ್ಲಿ ಹಣ ಡಬಲ್ ಮಾಡುತ್ತೇವೆ ಎಂದರು ನಾನು ನನ್ನೆ ಎಪ್ಪಿಎಫ್ಸಿ ಖಾತೆಯಿಂದ ಮೂರು ಲಕ್ಷ ಎಪ್ಪತ್ತೈದು ಸಾವಿರ ರೂಪಾಯಿ ಹಾಕಿದೆ

| Field | Outcome | Expected | Got (ASR) | Got (reference) | Diagnosis |
|---|---|---|---|---|---|
| scamType | fn | investment_task | - | investment_task | **extractor_form**: near-spelling variant of: ಟೆಲಿಗ್ರಾಮ್ |
| bank | fn | HDFC Bank | - | HDFC Bank | **extractor_form**: near-spelling variant of: ಎಚ್‌ಡಿಎಫ್‌ಸಿ |

### 5. d7kn-05 (story) - fails 75% of 4 runs

- Reference: ಇಂದು ಬೆಳಿಗ್ಗೆ ಒಂಬತ್ತೂಕಾಲಿಗೆ ಒಬ್ಬ ಡೆಲಿವರಿ ಹುಡುಗ ಪಾರ್ಸೆಲ್‌ಗೆ ಓಟಿಪಿ ಕೇಳಿದ, ಹೇಳಿದ ತಕ್ಷಣ ನನ್ನ ಆಕ್ಸಿಸ್ ಬ್ಯಾಂಕ್ ಖಾತೆಯಿಂದ ಒಂಬೈನೂರ ತೊಂಬತ್ತೊಂಬತ್ತು ರೂಪಾಯಿ ಹೋಯಿತು
- Transcript (`d7kn-05__AvaDev7__r0__kn`): ಇಂದು ಬೆಳಿಗ್ಗೆ ಒಂಬತ್ತು ಕಾಲಿಗೆ ಒಬ್ಬಡೆಲಿವರಿ ಹುಡುಗ ಪಾರ್ಸಿಲ್ಲಿ ಒಟ್ಟಿಪಿ ಕೇಳಿದ ಹೇಳಿದ ತಕ್ಷಣವನ್ನು ಆಕ್ಸಿಸ್ ಬ್ಯಾಂಕ್ ಖಾತೆಯಿಂದ ಒಂಬೈನೂರು ತೊಂಬತ್ತೊಂಬತ್ತು ರೂಪಾಯಿ ಹೊಯ್ತು

| Field | Outcome | Expected | Got (ASR) | Got (reference) | Diagnosis |
|---|---|---|---|---|---|
| scamType | fn | otp_shared | - | otp_shared | **asr**: ASR lost/changed: ಓಟಿಪಿ |
