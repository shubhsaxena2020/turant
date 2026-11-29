# Turant pipeline eval: dev4A_ta_base_p1

Generated 2026-11-29T01:53:24.633Z. Extractor: `..\prototype\src\lib\extract.ts`. 280 cases, 16 ASR transcripts scored.
Speech: edge-tts Indian neural voices (2 per language, 3 for en) -> 16 kHz mono -> optional synthetic noise -> local Whisper large-v3-turbo (int8, OpenVINO) with the language token forced -> `extractFields` / `interpret` / `parseCorrection`. Fixed clock: Sat Nov 21 2026 12:00:00 GMT+0530 (India Standard Time).

## Headline

| Input | Runs | Case fully correct % | Unambiguous-only % | Field P | Field R | Field F1 | WER % | CER % |
|---|---|---|---|---|---|---|---|---|
| Reference text (perfect ASR) | 280 | 100.0 | 100.0 | 100.0 | 100.0 | 100.0 | - | - |
| ASR clean, normal rate | 0 | - | - | - | - | - | - | - |
| ASR noise 15 dB | 0 | - | - | - | - | - | - | - |
| ASR noise 5 dB | 0 | - | - | - | - | - | - | - |
| ASR rate -15% / +15% | 0 | - | - | - | - | - | - | - |
| ASR all (forced language) | 16 | 18.8 | 18.8 | 85.0 | 68.0 | 75.6 | 39.2 | 25.9 |

**Ceiling for extract.ts work alone** (every `extractor` and `extractor_form` error below fixed, ASR unchanged): -% of clean runs and 18.8% of all runs fully correct. Per language (clean): hi -%, en -%, bn -%, ta -%, te -%, mr -%, kn -%. The rest needs ASR changes.

"Case fully correct": every expected field right and nothing spurious. Field P/R/F1 are micro-averaged over all fields (a wrong value counts as both a false positive and a false negative). WER/CER are against the native-script reference after light normalisation; Whisper's choice of digits vs number words and Latin vs native script inflates them, so read WER as relative, not absolute.

## Per field

| Field | Support | Ref P | Ref R | Ref F1 | ASR-clean P | ASR-clean R | ASR-clean F1 | ASR-all F1 |
|---|---|---|---|---|---|---|---|---|
| amount | 166 | 100.0 | 100.0 | 100.0 | - | - | - | 58.1 |
| time | 113 | 100.0 | 100.0 | 100.0 | - | - | - | 100.0 |
| scamType | 81 | 100.0 | 100.0 | 100.0 | - | - | - | 85.7 |
| bank | 97 | 100.0 | 100.0 | 100.0 | - | - | - | 90.9 |
| paymentApp | 29 | 100.0 | 100.0 | 100.0 | - | - | - | 66.7 |
| utr | 21 | 100.0 | 100.0 | 100.0 | - | - | - | 66.7 |
| suspectUpi | 16 | 100.0 | 100.0 | 100.0 | - | - | - | - |
| suspectPhone | 29 | 100.0 | 100.0 | 100.0 | - | - | - | - |
| suspectAccount | 7 | 100.0 | 100.0 | 100.0 | - | - | - | - |
| intent | 7 | 100.0 | 100.0 | 100.0 | - | - | - | - |
| **micro** | 566 | 100.0 | 100.0 | 100.0 | - | - | - | 75.6 |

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
| clean | 8 | 25.0 | 78.3 | 38.4 | 26.0 |
| fast null dB | 2 | 50.0 | 85.7 | 9.7 | 2.7 |
| phone8k null dB | 2 | 0.0 | 80.0 | 46.2 | 24.4 |
| pink10 10 dB | 2 | 0.0 | 60.0 | 39.4 | 31.7 |
| slow null dB | 2 | 0.0 | 60.0 | 62.9 | 49.2 |

| SNR (clean = all base clips) | Runs | Fully correct % | Field F1 | WER % |
|---|---|---|---|---|
| clean | 14 | 21.4 | 77.5 | 39.2 |
| 10 dB | 2 | 0.0 | 60.0 | 39.4 |

| Voice (clean, normal rate) | Runs | Fully correct % | Field F1 | WER % | CER % |
|---|---|---|---|---|---|

| Rate (clean) | Runs | Fully correct % | Field F1 | WER % |
|---|---|---|---|---|
| +0% | 8 | 25.0 | 78.3 | 38.4 |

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
| all forced-language runs | 16 | 15 (94%) | 1 (6%) | 0 (0%) | 0 |
| clean | 12 | 12 (100%) | 0 (0%) | 0 (0%) | 0 |
| 10 dB | 4 | 3 (75%) | 1 (25%) | 0 (0%) | 0 |

| Field | Errors | asr | extractor_form | extractor |
|---|---|---|---|---|
| amount | 7 | 6 | 1 | 0 |
| paymentApp | 3 | 3 | 0 | 0 |
| suspectUpi | 2 | 2 | 0 | 0 |
| scamType | 2 | 2 | 0 | 0 |
| utr | 1 | 1 | 0 | 0 |
| bank | 1 | 1 | 0 | 0 |

| Lang | Errors | asr | extractor_form | extractor |
|---|---|---|---|---|
| ta | 16 | 15 | 1 | 0 |

## Biggest failure clusters (field x language x cause)

| # | Field | Lang | Cause | Outcome | Runs broken | Cases |
|---|---|---|---|---|---|---|
| 1 | amount | ta | asr | wrong | 6 | ta-04 ta-06 ta-14 |
| 2 | paymentApp | ta | asr | fn | 3 | ta-02 ta-08 |
| 3 | suspectUpi | ta | asr | fn | 2 | ta-10 |
| 4 | scamType | ta | asr | fn | 2 | ta-16 |
| 5 | utr | ta | asr | fn | 1 | ta-14 |
| 6 | amount | ta | extractor_form | fn | 1 | ta-16 |
| 7 | bank | ta | asr | fn | 1 | ta-16 |

## Worst 40 failures

Ranked by the share of a case's ASR runs (all voices, noise, rates) that are not fully correct, at most 6 per language. Transcript shown is one failing run (clean run first where possible).

### 1. ta-16 (story) - fails 100% of 2 runs

- Reference: என் account-ல இருந்து 20,000 rupees debit ஆயிடுச்சு, ICICI bank, ஒரு மணி நேரத்துக்கு முன்னாடி customer care-க்கு கால் பண்ணேன்
- Transcript (`ta-16__WilliamDev4__r0__ta`): எனக்கவுண்ட் இருந்து இருபதாயிரம் ரூபீஸ் டெவிட் ஆயிடுச்சு ஐசிஐசிஐ பேங்க் ஒரு மணி நேரத்துக்கு முன்னாடி கஷ்டமா கேக்க கால் பண்ணேன்

| Field | Outcome | Expected | Got (ASR) | Got (reference) | Diagnosis |
|---|---|---|---|---|---|
| scamType | fn | fake_customer_care | - | fake_customer_care | **asr**: ASR lost/changed: customer care-க்கு |

### 2. ta-14 (story) - fails 100% of 2 runs

- Reference: UPI ரெஃபரன்ஸ் நம்பர் 4 0 3 2 1 8 7 6 5 4 3 2, ஐயாயிரம் ரூபாய் போச்சு
- Transcript (`ta-14__EmmaDev4__r0__ta`): யூபிஐ ரேன்ஸ் நம்பர் நான்கு பூச்சிய மூன்று இரண்டு ஒன்று எட்டு ஏழு ஆறு ஐந்து நான்கு மூன்று இரண்டு ஐயாயிரம் ரூபாய் போச்சு

| Field | Outcome | Expected | Got (ASR) | Got (reference) | Diagnosis |
|---|---|---|---|---|---|
| amount | wrong | 5000 | 7000 | 5000 | **asr**: value not in the transcript |
| utr | fn | 403218765432 | - | 403218765432 | **asr**: value not in the transcript |

### 3. ta-04 (story) - fails 100% of 2 runs

- Reference: ஒருத்தர் தவறுதலாக பணம் அனுப்பிட்டேன்னு சொல்லி திருப்பி அனுப்ப சொன்னார், நான் கூகுள் பே மூலமா பன்னிரண்டாயிரத்து ஐநூறு ரூபாய் அனுப்பிட்டேன், இரண்டு மணி நேரத்துக்கு முன்னாடி
- Transcript (`ta-04__WilliamDev4__r0__ta`): ஒருத்தர் தவறுதலாக பணம் அனுப்பிட்டேன் சொல்லி திருப்பி அனுப்ப சொன்னார் நான் கூகுள் பே மூலமா பன்னெண்டு ஆயிரத்து ஐநூறு ரூபாய் அனுப்பிட்டேன் இரண்டு மணி நேரத்துக்கு முன்னாடி

| Field | Outcome | Expected | Got (ASR) | Got (reference) | Diagnosis |
|---|---|---|---|---|---|
| amount | wrong | 12500 | 1500 | 12500 | **asr**: value not in the transcript |

### 4. ta-06 (story) - fails 100% of 2 runs

- Reference: டெலிகிராம்ல பார்ட் டைம் ஜாப் டாஸ்க் கொடுத்தாங்க, அப்புறம் இன்வெஸ்ட் பண்ண சொன்னாங்க, நான் நாற்பத்தேழாயிரம் ரூபாய் போட்டுட்டேன், கோட்டக் பேங்க்ல இருந்து
- Transcript (`ta-06__EmmaDev4__r0__ta`): தெளிகிறாமல் பார்த்த ஜாப்தாஸ் கொடுத்தாங்க அப்புறம் இன்வெஸ்ட் பண்ண சொன்னாங்க நான் நாற்பத்து ஏழாயிரம் ரூபாய் போட்டுட்டேன் கோட்டக் பெங்கள் இருந்து

| Field | Outcome | Expected | Got (ASR) | Got (reference) | Diagnosis |
|---|---|---|---|---|---|
| amount | wrong | 47000 | 7000 | 47000 | **asr**: value not in the transcript |

### 5. ta-08 (story) - fails 100% of 2 runs

- Reference: ஒரு வீடியோ கால் வந்தது, ரெக்கார்ட் பண்ணி இப்போ மிரட்டல் பண்றாங்க, பேடிஎம் மூலமா பதினைந்தாயிரம் ரூபாய் கொடுத்துட்டேன்
- Transcript (`ta-08__WilliamDev4__r0__ta`): ஒரு வீடியோ கால் வந்தது ரெக்கார்ட் பண்ணி இப்போ மிரட்டல் பண்ணிட்டாங்க பிடி மூலமா பதினைந்தாயிரம் ரூபாய் கொடுத்துட்டேன்

| Field | Outcome | Expected | Got (ASR) | Got (reference) | Diagnosis |
|---|---|---|---|---|---|
| paymentApp | fn | Paytm | - | Paytm | **asr**: ASR lost/changed: பேடிஎம் |

### 6. ta-10 (story) - fails 100% of 2 runs

- Reference: UPI ID rahul dot kyc at ybl க்கு எட்டாயிரம் ரூபாய் அனுப்பினேன், இருபது நிமிஷத்துக்கு முன்னாடி
- Transcript (`ta-10__EmmaDev4__r0__ta`): யூபிஐ ஐடி ராகுல் டாட் கே வாய்சியட் வாய்பில் க்கு எட்டாயிரம் ரூபாய் அனுப்பினேன் இருபது நிமிஷத்துக்கு முன்னாடி

| Field | Outcome | Expected | Got (ASR) | Got (reference) | Diagnosis |
|---|---|---|---|---|---|
| suspectUpi | fn | rahul.kyc@ybl | - | rahul.kyc@ybl | **asr**: value not in the transcript |
