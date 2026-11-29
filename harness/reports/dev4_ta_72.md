# Turant pipeline eval: dev4_ta_72

Generated 2026-11-29T02:32:56.067Z. Extractor: `..\prototype\src\lib\extract.ts`. 280 cases, 32 ASR transcripts scored.
Speech: edge-tts Indian neural voices (2 per language, 3 for en) -> 16 kHz mono -> optional synthetic noise -> local Whisper large-v3-turbo (int8, OpenVINO) with the language token forced -> `extractFields` / `interpret` / `parseCorrection`. Fixed clock: Sat Nov 21 2026 12:00:00 GMT+0530 (India Standard Time).

## Headline

| Input | Runs | Case fully correct % | Unambiguous-only % | Field P | Field R | Field F1 | WER % | CER % |
|---|---|---|---|---|---|---|---|---|
| Reference text (perfect ASR) | 280 | 100.0 | 100.0 | 100.0 | 100.0 | 100.0 | - | - |
| ASR clean, normal rate | 0 | - | - | - | - | - | - | - |
| ASR noise 15 dB | 0 | - | - | - | - | - | - | - |
| ASR noise 5 dB | 0 | - | - | - | - | - | - | - |
| ASR rate -15% / +15% | 0 | - | - | - | - | - | - | - |
| ASR all (forced language) | 32 | 34.4 | 34.4 | 89.9 | 71.0 | 79.3 | 41.0 | 26.2 |

**Ceiling for extract.ts work alone** (every `extractor` and `extractor_form` error below fixed, ASR unchanged): -% of clean runs and 34.4% of all runs fully correct. Per language (clean): hi -%, en -%, bn -%, ta -%, te -%, mr -%, kn -%. The rest needs ASR changes.

"Case fully correct": every expected field right and nothing spurious. Field P/R/F1 are micro-averaged over all fields (a wrong value counts as both a false positive and a false negative). WER/CER are against the native-script reference after light normalisation; Whisper's choice of digits vs number words and Latin vs native script inflates them, so read WER as relative, not absolute.

## Per field

| Field | Support | Ref P | Ref R | Ref F1 | ASR-clean P | ASR-clean R | ASR-clean F1 | ASR-all F1 |
|---|---|---|---|---|---|---|---|---|
| amount | 166 | 100.0 | 100.0 | 100.0 | - | - | - | 71.0 |
| time | 113 | 100.0 | 100.0 | 100.0 | - | - | - | 94.7 |
| scamType | 81 | 100.0 | 100.0 | 100.0 | - | - | - | 89.7 |
| bank | 97 | 100.0 | 100.0 | 100.0 | - | - | - | 85.7 |
| paymentApp | 29 | 100.0 | 100.0 | 100.0 | - | - | - | 66.7 |
| utr | 21 | 100.0 | 100.0 | 100.0 | - | - | - | 85.7 |
| suspectUpi | 16 | 100.0 | 100.0 | 100.0 | - | - | - | - |
| suspectPhone | 29 | 100.0 | 100.0 | 100.0 | - | - | - | - |
| suspectAccount | 7 | 100.0 | 100.0 | 100.0 | - | - | - | - |
| intent | 7 | 100.0 | 100.0 | 100.0 | - | - | - | - |
| **micro** | 566 | 100.0 | 100.0 | 100.0 | - | - | - | 79.3 |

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
| hi | 100.0 / - | 100.0 / - | 100.0 / - | 100.0 / - | 100.0 / - | 100.0 / - | 100.0 / - | 100.0 / - | 100.0 / - |
| en | 100.0 / - | 100.0 / - | 100.0 / - | 100.0 / - | 100.0 / - | 100.0 / - | 100.0 / - | 100.0 / - | 100.0 / - |
| bn | 100.0 / - | 100.0 / - | 100.0 / - | 100.0 / - | 100.0 / - | 100.0 / - | 100.0 / - | 100.0 / - | 100.0 / - |
| ta | 100.0 / - | 100.0 / - | 100.0 / - | 100.0 / - | 100.0 / - | 100.0 / - | 100.0 / - | 100.0 / - | 100.0 / - |
| te | 100.0 / - | 100.0 / - | 100.0 / - | 100.0 / - | 100.0 / - | 100.0 / - | 100.0 / - | 100.0 / - | 100.0 / - |
| mr | 100.0 / - | 100.0 / - | 100.0 / - | 100.0 / - | 100.0 / - | 100.0 / - | 100.0 / - | 100.0 / - | 100.0 / - |
| kn | 100.0 / - | 100.0 / - | 100.0 / - | 100.0 / - | 100.0 / - | 100.0 / - | 100.0 / - | 100.0 / - | 100.0 / - |

## Noise, voice, speaking rate

| Condition | Runs | Fully correct % | Field F1 | WER % | CER % |
|---|---|---|---|---|---|
| clean | 16 | 43.8 | 82.6 | 40.4 | 26.3 |
| fast null dB | 4 | 50.0 | 88.0 | 25.0 | 17.3 |
| phone8k null dB | 4 | 0.0 | 63.2 | 59.0 | 37.2 |
| pink10 10 dB | 4 | 25.0 | 78.3 | 28.1 | 17.1 |
| slow null dB | 4 | 25.0 | 70.0 | 55.7 | 37.5 |

| SNR (clean = all base clips) | Runs | Fully correct % | Field F1 | WER % |
|---|---|---|---|---|
| clean | 28 | 35.7 | 79.5 | 42.9 |
| 10 dB | 4 | 25.0 | 78.3 | 28.1 |

| Voice (clean, normal rate) | Runs | Fully correct % | Field F1 | WER % | CER % |
|---|---|---|---|---|---|

| Rate (clean) | Runs | Fully correct % | Field F1 | WER % |
|---|---|---|---|---|
| +0% | 16 | 43.8 | 82.6 | 40.4 |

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
| all forced-language runs | 29 | 25 (86%) | 4 (14%) | 0 (0%) | 0 |
| clean | 24 | 21 (88%) | 3 (13%) | 0 (0%) | 0 |
| 10 dB | 5 | 4 (80%) | 1 (20%) | 0 (0%) | 0 |

| Field | Errors | asr | extractor_form | extractor |
|---|---|---|---|---|
| amount | 10 | 8 | 2 | 0 |
| paymentApp | 6 | 6 | 0 | 0 |
| suspectUpi | 4 | 4 | 0 | 0 |
| bank | 3 | 3 | 0 | 0 |
| scamType | 3 | 3 | 0 | 0 |
| time | 2 | 0 | 2 | 0 |
| utr | 1 | 1 | 0 | 0 |

| Lang | Errors | asr | extractor_form | extractor |
|---|---|---|---|---|
| ta | 29 | 25 | 4 | 0 |

## Biggest failure clusters (field x language x cause)

| # | Field | Lang | Cause | Outcome | Runs broken | Cases |
|---|---|---|---|---|---|---|
| 1 | amount | ta | asr | wrong | 8 | ta-06 ta-14 |
| 2 | paymentApp | ta | asr | fn | 6 | ta-02 ta-04 ta-08 |
| 3 | suspectUpi | ta | asr | fn | 4 | ta-10 |
| 4 | bank | ta | asr | fn | 3 | ta-06 ta-16 |
| 5 | scamType | ta | asr | fn | 3 | ta-16 |
| 6 | time | ta | extractor_form | fn | 2 | ta-10 |
| 7 | amount | ta | extractor_form | fn | 2 | ta-16 |
| 8 | utr | ta | asr | fn | 1 | ta-14 |

## Worst 40 failures

Ranked by the share of a case's ASR runs (all voices, noise, rates) that are not fully correct, at most 6 per language. Transcript shown is one failing run (clean run first where possible).

### 1. ta-06 (story) - fails 100% of 4 runs

- Reference: டெலிகிராம்ல பார்ட் டைம் ஜாப் டாஸ்க் கொடுத்தாங்க, அப்புறம் இன்வெஸ்ட் பண்ண சொன்னாங்க, நான் நாற்பத்தேழாயிரம் ரூபாய் போட்டுட்டேன், கோட்டக் பேங்க்ல இருந்து
- Transcript (`ta-06__EmmaDev4__r0__ta`): தெளிகிறாமல் பார்த்த ஜாப்தாஸ் கொடுத்தாங்க அப்புறம் இன்வெஸ்ட் பண்ண சொன்னாங்க நான் நாற்பத்து ஏழாயிரம் ரூபாய் போட்டுட்டேன் கோட்டக் பெங்கள் இருந்து

| Field | Outcome | Expected | Got (ASR) | Got (reference) | Diagnosis |
|---|---|---|---|---|---|
| amount | wrong | 47000 | 7000 | 47000 | **asr**: value not in the transcript |

### 2. ta-10 (story) - fails 100% of 4 runs

- Reference: UPI ID rahul dot kyc at ybl க்கு எட்டாயிரம் ரூபாய் அனுப்பினேன், இருபது நிமிஷத்துக்கு முன்னாடி
- Transcript (`ta-10__EmmaDev4__r0__ta`): யூபிஐ ஐடி ராகுல் டாட் கே வாய்சியட் வாய்பில் க்கு எட்டாயிரம் ரூபாய் அனுப்பினேன் இருபது நிமிஷத்துக்கு முன்னாடி

| Field | Outcome | Expected | Got (ASR) | Got (reference) | Diagnosis |
|---|---|---|---|---|---|
| suspectUpi | fn | rahul.kyc@ybl | - | rahul.kyc@ybl | **asr**: value not in the transcript |

### 3. ta-14 (story) - fails 100% of 4 runs

- Reference: UPI ரெஃபரன்ஸ் நம்பர் 4 0 3 2 1 8 7 6 5 4 3 2, ஐயாயிரம் ரூபாய் போச்சு
- Transcript (`ta-14__EmmaDev4__r0__ta`): யூபிஐ ரேன்ஸ் நம்பர் நான்கு பூச்சிய மூன்று இரண்டு ஒன்று எட்டு ஏழு ஆறு ஐந்து நான்கு மூன்று இரண்டு ஐயாயிரம் ரூபாய் போச்சு

| Field | Outcome | Expected | Got (ASR) | Got (reference) | Diagnosis |
|---|---|---|---|---|---|
| amount | wrong | 5000 | 7000 | 5000 | **asr**: value not in the transcript |
| utr | fn | 403218765432 | - | 403218765432 | **asr**: value not in the transcript |

### 4. ta-08 (story) - fails 100% of 4 runs

- Reference: ஒரு வீடியோ கால் வந்தது, ரெக்கார்ட் பண்ணி இப்போ மிரட்டல் பண்றாங்க, பேடிஎம் மூலமா பதினைந்தாயிரம் ரூபாய் கொடுத்துட்டேன்
- Transcript (`ta-08__WilliamDev4__r0__ta`): ஒரு வீடியோ கால் வந்தது ரெக்கார்ட் பண்ணி இப்போ மிரட்டல் பண்ணிட்டாங்க பிடி மூலமா பதினைந்தாயிரம் ரூபாய் கொடுத்துட்டேன்

| Field | Outcome | Expected | Got (ASR) | Got (reference) | Diagnosis |
|---|---|---|---|---|---|
| paymentApp | fn | Paytm | - | Paytm | **asr**: ASR lost/changed: பேடிஎம் |

### 5. ta-16 (story) - fails 75% of 4 runs

- Reference: என் account-ல இருந்து 20,000 rupees debit ஆயிடுச்சு, ICICI bank, ஒரு மணி நேரத்துக்கு முன்னாடி customer care-க்கு கால் பண்ணேன்
- Transcript (`ta-16__WilliamDev4__r0__pink10__ta`): எனக்கும் இருந்து இருபதாயிரம் ரூபிஸ் டெபிட் ஆயிடுச்சு சிசி பேங்க் ஒரு மணி நேரத்துக்கு முன்னாடி கஷ்மா கேக்கு கால் பண்ணேன்

| Field | Outcome | Expected | Got (ASR) | Got (reference) | Diagnosis |
|---|---|---|---|---|---|
| amount | fn | 20000 | - | 20000 | **extractor_form**: value is in the transcript but not parsed |
| scamType | fn | fake_customer_care | - | fake_customer_care | **asr**: ASR lost/changed: customer care-க்கு |
| bank | fn | ICICI Bank | - | ICICI Bank | **asr**: ASR lost/changed: ICICI |

### 6. ta-02 (story) - fails 25% of 4 runs

- Reference: அண்ணா சீக்கிரம், என் அக்கவுண்ட்ல இருந்து ஐயாயிரம் ரூபாய் போச்சு, போன்பே மூலமா, இப்பதான் நடந்தது
- Transcript (`ta-02__EmmaDev4__r0__phone8k__ta`): அண்ணா சீக்கிரம் என் அக்கவுண்ட் இருந்து ஐயாயிரம் ரூபாய் பேச்சு பேன் பை மூலமா இப்பதான் நடந்தது

| Field | Outcome | Expected | Got (ASR) | Got (reference) | Diagnosis |
|---|---|---|---|---|---|
| paymentApp | fn | PhonePe | - | PhonePe | **asr**: ASR lost/changed: போன்பே |
