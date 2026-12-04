# Turant pipeline eval: dev5_ta_94

Generated 2026-11-30T15:12:11.075Z. Extractor: `..\prototype\src\lib\extract.ts`. 42 cases, 24 ASR transcripts scored.
Speech: edge-tts Indian neural voices (2 per language, 3 for en) -> 16 kHz mono -> optional synthetic noise -> local Whisper large-v3-turbo (int8, OpenVINO) with the language token forced -> `extractFields` / `interpret` / `parseCorrection`. Fixed clock: Sat Nov 21 2026 12:00:00 GMT+0530 (India Standard Time).

## Headline

| Input | Runs | Case fully correct % | Unambiguous-only % | Field P | Field R | Field F1 | WER % | CER % |
|---|---|---|---|---|---|---|---|---|
| Reference text (perfect ASR) | 42 | 100.0 | 100.0 | 100.0 | 100.0 | 100.0 | - | - |
| ASR clean, normal rate | 0 | - | - | - | - | - | - | - |
| ASR noise 15 dB | 0 | - | - | - | - | - | - | - |
| ASR noise 5 dB | 0 | - | - | - | - | - | - | - |
| ASR rate -15% / +15% | 0 | - | - | - | - | - | - | - |
| ASR all (forced language) | 24 | 79.2 | 79.2 | 98.6 | 88.8 | 93.4 | 33.1 | 8.4 |

**Ceiling for extract.ts work alone** (every `extractor` and `extractor_form` error below fixed, ASR unchanged): -% of clean runs and 79.2% of all runs fully correct. Per language (clean): hi -%, en -%, bn -%, ta -%, te -%, mr -%, kn -%. The rest needs ASR changes.

"Case fully correct": every expected field right and nothing spurious. Field P/R/F1 are micro-averaged over all fields (a wrong value counts as both a false positive and a false negative). WER/CER are against the native-script reference after light normalisation; Whisper's choice of digits vs number words and Latin vs native script inflates them, so read WER as relative, not absolute.

## Per field

| Field | Support | Ref P | Ref R | Ref F1 | ASR-clean P | ASR-clean R | ASR-clean F1 | ASR-all F1 |
|---|---|---|---|---|---|---|---|---|
| amount | 39 | 100.0 | 100.0 | 100.0 | - | - | - | 100.0 |
| time | 22 | 100.0 | 100.0 | 100.0 | - | - | - | 91.7 |
| scamType | 34 | 100.0 | 100.0 | 100.0 | - | - | - | 91.9 |
| bank | 21 | 100.0 | 100.0 | 100.0 | - | - | - | 85.7 |
| paymentApp | 17 | 100.0 | 100.0 | 100.0 | - | - | - | 90.9 |
| utr | 0 | - | - | - | - | - | - | - |
| suspectUpi | 1 | 100.0 | 100.0 | 100.0 | - | - | - | - |
| suspectPhone | 3 | 100.0 | 100.0 | 100.0 | - | - | - | - |
| suspectAccount | 0 | - | - | - | - | - | - | - |
| intent | 0 | - | - | - | - | - | - | - |
| **micro** | 137 | 100.0 | 100.0 | 100.0 | - | - | - | 93.4 |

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
| clean | 12 | 83.3 | 96.1 | 32.4 | 7.8 |
| fast null dB | 3 | 66.7 | 94.1 | 44.1 | 13.1 |
| phone8k null dB | 3 | 66.7 | 80.0 | 35.1 | 7.3 |
| pink10 10 dB | 3 | 66.7 | 87.5 | 38.2 | 9.3 |
| slow null dB | 3 | 100.0 | 100.0 | 18.9 | 6.0 |

| SNR (clean = all base clips) | Runs | Fully correct % | Field F1 | WER % |
|---|---|---|---|---|
| clean | 21 | 81.0 | 94.1 | 32.4 |
| 10 dB | 3 | 66.7 | 87.5 | 38.2 |

| Voice (clean, normal rate) | Runs | Fully correct % | Field F1 | WER % | CER % |
|---|---|---|---|---|---|

| Rate (clean) | Runs | Fully correct % | Field F1 | WER % |
|---|---|---|---|---|
| +0% | 12 | 83.3 | 96.1 | 32.4 |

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
| all forced-language runs | 9 | 7 (78%) | 2 (22%) | 0 (0%) | 0 |
| clean | 7 | 5 (71%) | 2 (29%) | 0 (0%) | 0 |
| 10 dB | 2 | 2 (100%) | 0 (0%) | 0 (0%) | 0 |

| Field | Errors | asr | extractor_form | extractor |
|---|---|---|---|---|
| bank | 3 | 3 | 0 | 0 |
| scamType | 3 | 3 | 0 | 0 |
| paymentApp | 2 | 1 | 1 | 0 |
| time | 1 | 0 | 1 | 0 |

| Lang | Errors | asr | extractor_form | extractor |
|---|---|---|---|---|
| ta | 9 | 7 | 2 | 0 |

## Biggest failure clusters (field x language x cause)

| # | Field | Lang | Cause | Outcome | Runs broken | Cases |
|---|---|---|---|---|---|---|
| 1 | bank | ta | asr | fn | 3 | d5ta-02 d5ta-04 |
| 2 | scamType | ta | asr | fn | 3 | d5ta-04 d5ta-05 |
| 3 | paymentApp | ta | asr | fn | 1 | d5ta-05 |
| 4 | time | ta | extractor_form | wrong | 1 | d5ta-05 |
| 5 | paymentApp | ta | extractor_form | fn | 1 | d5ta-05 |

## Worst 40 failures

Ranked by the share of a case's ASR runs (all voices, noise, rates) that are not fully correct, at most 6 per language. Transcript shown is one failing run (clean run first where possible).

### 1. d5ta-05 (story) - fails 50% of 4 runs

- Reference: ரெண்டு மணி நேரத்துக்கு முன்னாடி க்யூஆர் கோட் ஸ்கேன் பண்ணேன், போன்பே மூலமா நாலாயிரம் ரூபாய் போச்சு
- Transcript (`d5ta-05__ValluvarDev5__r0__ta`): இரண்டு மணி நேரத்துக்கு முன்னாடி கியூர் கோர்ட் கேன் பண்ணேன் போன்ற மூலமா நாலாயிரம் ரூபாய் போச்சு

| Field | Outcome | Expected | Got (ASR) | Got (reference) | Diagnosis |
|---|---|---|---|---|---|
| scamType | fn | qr_scan | - | qr_scan | **asr**: ASR lost/changed: ஸ்கேன் |
| paymentApp | fn | PhonePe | - | PhonePe | **asr**: ASR lost/changed: போன்பே |

### 2. d5ta-02 (story) - fails 50% of 4 runs

- Reference: டெலிகிராம்ல டாஸ்க் கொடுத்து இன்வெஸ்ட் பண்ண சொன்னாங்க, நான் ஐசிஐசிஐ அக்கவுண்ட்ல இருந்து மூணு லட்சம் ரூபாய் போட்டேன்
- Transcript (`d5ta-02__ValluvarDev5__r0__ta`): டெலிகிராம் டாஸ் கொடுத்து இன்வெஸ்ட் பண்ண சொன்னாங்க நான் ஐசேசே அக்கவுண்டில் இருந்து மூன்று லட்சம் ரூபாய் போட்டேன்

| Field | Outcome | Expected | Got (ASR) | Got (reference) | Diagnosis |
|---|---|---|---|---|---|
| bank | fn | ICICI Bank | - | ICICI Bank | **asr**: ASR lost/changed: ஐசிஐசிஐ |

### 3. d5ta-04 (story) - fails 25% of 4 runs

- Reference: ஓடிபி சொன்னதும் எஸ்பிஐ அக்கவுண்ட்ல இருந்து ஒன்பதாயிரத்து ஐநூறு ரூபாய் டெபிட் ஆயிடுச்சு
- Transcript (`d5ta-04__ValluvarDev5__r0__pink10__ta`): ஓடிப்பே சொன்னதும் எஸ் டி அக்காவுங்கள இருந்து ஒன்பதாயிரத்து ஐநூறு ரூபாய் டெபிட் ஆயிடுச்சு.

| Field | Outcome | Expected | Got (ASR) | Got (reference) | Diagnosis |
|---|---|---|---|---|---|
| scamType | fn | otp_shared | - | otp_shared | **asr**: ASR lost/changed: ஓடிபி |
| bank | fn | State Bank of India (SBI) | - | State Bank of India (SBI) | **asr**: ASR lost/changed: எஸ்பிஐ |
