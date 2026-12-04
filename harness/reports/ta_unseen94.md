# Turant pipeline eval: ta_unseen94

Generated 2026-11-30T14:53:28.779Z. Extractor: `..\prototype\src\lib\extract.ts`. 280 cases, 160 ASR transcripts scored.
Speech: edge-tts Indian neural voices (2 per language, 3 for en) -> 16 kHz mono -> optional synthetic noise -> local Whisper large-v3-turbo (int8, OpenVINO) with the language token forced -> `extractFields` / `interpret` / `parseCorrection`. Fixed clock: Sat Nov 21 2026 12:00:00 GMT+0530 (India Standard Time).

## Headline

| Input | Runs | Case fully correct % | Unambiguous-only % | Field P | Field R | Field F1 | WER % | CER % |
|---|---|---|---|---|---|---|---|---|
| Reference text (perfect ASR) | 280 | 100.0 | 100.0 | 100.0 | 100.0 | 100.0 | - | - |
| ASR clean, normal rate | 0 | - | - | - | - | - | - | - |
| ASR noise 15 dB | 40 | 57.5 | 57.5 | 96.9 | 77.5 | 86.1 | 50.0 | 44.4 |
| ASR noise 5 dB | 40 | 52.5 | 52.5 | 96.6 | 71.3 | 82.0 | 53.5 | 46.4 |
| ASR rate -15% / +15% | 0 | - | - | - | - | - | - | - |
| ASR all (forced language) | 160 | 59.4 | 59.4 | 96.9 | 77.2 | 85.9 | 51.8 | 45.1 |

**Ceiling for extract.ts work alone** (every `extractor` and `extractor_form` error below fixed, ASR unchanged): -% of clean runs and 61.3% of all runs fully correct. Per language (clean): hi -%, en -%, bn -%, ta -%, te -%, mr -%, kn -%. The rest needs ASR changes.

"Case fully correct": every expected field right and nothing spurious. Field P/R/F1 are micro-averaged over all fields (a wrong value counts as both a false positive and a false negative). WER/CER are against the native-script reference after light normalisation; Whisper's choice of digits vs number words and Latin vs native script inflates them, so read WER as relative, not absolute.

## Per field

| Field | Support | Ref P | Ref R | Ref F1 | ASR-clean P | ASR-clean R | ASR-clean F1 | ASR-all F1 |
|---|---|---|---|---|---|---|---|---|
| amount | 166 | 100.0 | 100.0 | 100.0 | - | - | - | 88.8 |
| time | 113 | 100.0 | 100.0 | 100.0 | - | - | - | 100.0 |
| scamType | 81 | 100.0 | 100.0 | 100.0 | - | - | - | 84.2 |
| bank | 97 | 100.0 | 100.0 | 100.0 | - | - | - | 82.1 |
| paymentApp | 29 | 100.0 | 100.0 | 100.0 | - | - | - | 60.9 |
| utr | 21 | 100.0 | 100.0 | 100.0 | - | - | - | 73.7 |
| suspectUpi | 16 | 100.0 | 100.0 | 100.0 | - | - | - | - |
| suspectPhone | 29 | 100.0 | 100.0 | 100.0 | - | - | - | 81.5 |
| suspectAccount | 7 | 100.0 | 100.0 | 100.0 | - | - | - | - |
| intent | 7 | 100.0 | 100.0 | 100.0 | - | - | - | 100.0 |
| **micro** | 566 | 100.0 | 100.0 | 100.0 | - | - | - | 85.9 |

## Per language

| Lang | Ref fully correct % | ASR-clean fully correct % | ASR 5 dB fully correct % | Ref F1 | ASR-clean F1 | WER % | CER % | ID digits kept in transcript % |
|---|---|---|---|---|---|---|---|---|
| hi | 100.0 | - | - | 100.0 | - | - | - | - (n=0) |
| en | 100.0 | - | - | 100.0 | - | - | - | - (n=0) |
| bn | 100.0 | - | - | 100.0 | - | - | - | - (n=0) |
| ta | 100.0 | - | 52.5 | 100.0 | - | - | - | - (n=0) |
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
| babble 15 dB | 6 | 66.7 | 90.9 | 46.3 | 42.6 |
| babble 5 dB | 6 | 66.7 | 90.9 | 53.7 | 46.9 |
| clean | 80 | 63.8 | 87.7 | 51.8 | 44.7 |
| pink 15 dB | 16 | 37.5 | 78.7 | 55.0 | 45.9 |
| pink 5 dB | 16 | 31.3 | 70.2 | 62.6 | 50.1 |
| traffic 15 dB | 18 | 72.2 | 91.8 | 46.8 | 43.6 |
| traffic 5 dB | 18 | 66.7 | 90.0 | 45.2 | 42.6 |

| SNR (clean = all base clips) | Runs | Fully correct % | Field F1 | WER % |
|---|---|---|---|---|
| clean | 80 | 63.8 | 87.7 | 51.8 |
| 15 dB | 40 | 57.5 | 86.1 | 50.0 |
| 5 dB | 40 | 52.5 | 82.0 | 53.5 |

| Voice (clean, normal rate) | Runs | Fully correct % | Field F1 | WER % | CER % |
|---|---|---|---|---|---|

| Rate (clean) | Runs | Fully correct % | Field F1 | WER % |
|---|---|---|---|---|
| +0% | 80 | 63.8 | 87.7 | 51.8 |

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
| all forced-language runs | 73 | 68 (93%) | 5 (7%) | 0 (0%) | 0 |
| clean | 32 | 31 (97%) | 1 (3%) | 0 (0%) | 0 |
| 15 dB | 18 | 18 (100%) | 0 (0%) | 0 (0%) | 0 |
| 5 dB | 23 | 19 (83%) | 4 (17%) | 0 (0%) | 0 |

| Field | Errors | asr | extractor_form | extractor |
|---|---|---|---|---|
| bank | 17 | 17 | 0 | 0 |
| amount | 13 | 11 | 2 | 0 |
| scamType | 12 | 12 | 0 | 0 |
| paymentApp | 9 | 6 | 3 | 0 |
| suspectUpi | 8 | 8 | 0 | 0 |
| utr | 5 | 5 | 0 | 0 |
| suspectPhone | 5 | 5 | 0 | 0 |
| suspectAccount | 4 | 4 | 0 | 0 |

| Lang | Errors | asr | extractor_form | extractor |
|---|---|---|---|---|
| ta | 73 | 68 | 5 | 0 |

## Biggest failure clusters (field x language x cause)

| # | Field | Lang | Cause | Outcome | Runs broken | Cases |
|---|---|---|---|---|---|---|
| 1 | bank | ta | asr | fn | 17 | ta-13 ta-18 ta-21 ta-30 ta-06 ta-11 ta-16 |
| 2 | scamType | ta | asr | fn | 12 | ta-01 ta-09 ta-16 ta-35 ta-05 |
| 3 | amount | ta | asr | wrong | 8 | ta-06 ta-21 ta-24 |
| 4 | suspectUpi | ta | asr | fn | 8 | ta-10 ta-34 |
| 5 | paymentApp | ta | asr | fn | 6 | ta-08 ta-20 ta-02 |
| 6 | utr | ta | asr | fn | 5 | ta-32 ta-31 |
| 7 | suspectPhone | ta | asr | fn | 5 | ta-39 ta-22 |
| 8 | suspectAccount | ta | asr | fn | 4 | ta-19 |
| 9 | paymentApp | ta | extractor_form | fn | 3 | ta-02 ta-04 ta-20 |
| 10 | amount | ta | asr | fn | 3 | ta-23 ta-24 |
| 11 | amount | ta | extractor_form | fn | 2 | ta-16 |

## Worst 40 failures

Ranked by the share of a case's ASR runs (all voices, noise, rates) that are not fully correct, at most 6 per language. Transcript shown is one failing run (clean run first where possible).

### 1. ta-21 (story) - fails 100% of 4 runs

- Reference: கரண்ட் பில் மெசேஜ் வந்தது, லிங்க் கிளிக் பண்ணேன், 9999 ரூபாய் கட் ஆச்சு, ஸ்டேட் பேங்க்
- Transcript (`ta-21__RemyMultilingual__r0__ta`): கரண்பில் மெசேஜ் வந்தது லிங்கில் பண்ணேன் ஒன்பதாயிரத்தி தொள்ளாயிரத்தி தொண்ணூத்தி ஒன்பது ரூபாய் கட்டாட்சி ஸ்டேட் பெங்

| Field | Outcome | Expected | Got (ASR) | Got (reference) | Diagnosis |
|---|---|---|---|---|---|
| amount | wrong | 9999 | 9 | 9999 | **asr**: value not in the transcript |
| bank | fn | State Bank of India (SBI) | - | State Bank of India (SBI) | **asr**: ASR lost/changed: பேங்க் |

### 2. ta-16 (story) - fails 100% of 4 runs

- Reference: என் account-ல இருந்து 20,000 rupees debit ஆயிடுச்சு, ICICI bank, ஒரு மணி நேரத்துக்கு முன்னாடி customer care-க்கு கால் பண்ணேன்
- Transcript (`ta-16__GiuseppeMultilingual__r0__ta`): என கவுண்ட் இருந்து இருபதாயிரம் ரூபிஸ் டெபிட் ஆயிடுச்சு ஐசிஐசிஐ பேங்க் ஒரு மணி நேரத்துக்கு முன்னாடி கஷ்டம் கேக்க கால் பண்ணேன்

| Field | Outcome | Expected | Got (ASR) | Got (reference) | Diagnosis |
|---|---|---|---|---|---|
| scamType | fn | fake_customer_care | - | fake_customer_care | **asr**: ASR lost/changed: customer care-க்கு |

### 3. ta-01 (story) - fails 100% of 4 runs

- Reference: என் SBI கணக்கிலிருந்து 5000 ரூபாய் போய்விட்டது, 10 நிமிடங்களுக்கு முன்பு ஒருவர் KYC அப்டேட் செய்யச் சொன்னார்
- Transcript (`ta-01__RemyMultilingual__r0__ta`): என் எஸ் பி ஆய் கணக்கிலிருந்து ஐந்தாயிரம் ரூபாய் போய்விட்டது பத்து நிமிடங்களுக்கு முன்பு ஒருவர் கே வாய்ச்சி அப்டே செய்யச் சொன்னார்

| Field | Outcome | Expected | Got (ASR) | Got (reference) | Diagnosis |
|---|---|---|---|---|---|
| scamType | fn | fake_kyc | - | fake_kyc | **asr**: ASR lost/changed: KYC |

### 4. ta-10 (story) - fails 100% of 4 runs

- Reference: UPI ID rahul dot kyc at ybl க்கு எட்டாயிரம் ரூபாய் அனுப்பினேன், இருபது நிமிஷத்துக்கு முன்னாடி
- Transcript (`ta-10__GiuseppeMultilingual__r0__ta`): யூபிஐ ஐடி ராகுல் டாட் கே வாய்ச்சி அட்வாய் பியலுக்கு எட்டாயிரம் ரூபாய் அனுப்பினேன் இருபது நிமிஷத்துக்கு முன்னாடி

| Field | Outcome | Expected | Got (ASR) | Got (reference) | Diagnosis |
|---|---|---|---|---|---|
| suspectUpi | fn | rahul.kyc@ybl | - | rahul.kyc@ybl | **asr**: value not in the transcript |

### 5. ta-18 (story) - fails 100% of 4 runs

- Reference: இரண்டரை லட்சம் ரூபாய் முதலீடு பண்ண சொல்லி வாங்கிட்டாங்க, பணம் டபுள் ஆகும்னு சொன்னாங்க, யெஸ் பேங்க்
- Transcript (`ta-18__GiuseppeMultilingual__r0__ta`): இரண்டரை லட்சம் ரூபாய் முதலீடு பண்ண சொல்லி வாங்கிட்டாங்க பணம் டபுள் ஆகும்னு சொன்னாங்க எஸ்பி

| Field | Outcome | Expected | Got (ASR) | Got (reference) | Diagnosis |
|---|---|---|---|---|---|
| bank | fn | Yes Bank | - | Yes Bank | **asr**: ASR lost/changed: யெஸ் பேங்க் |

### 6. ta-19 (story) - fails 100% of 4 runs

- Reference: பணம் போன அக்கவுண்ட் நம்பர் 5 0 1 0 0 2 3 4 5 6 7 8 1 2
- Transcript (`ta-19__RemyMultilingual__r0__ta`): பணம் போன அக்கவின் நம்பர் ஐந்து பூஜ்ஜியம் ஒன்னு பூஜ்ஜியம் பூஜ்ஜியம் இரண்டு மூன்று நான்கு ஐந்து ஆறு ஏழு எட்டு ஒன்று இரண்டு

| Field | Outcome | Expected | Got (ASR) | Got (reference) | Diagnosis |
|---|---|---|---|---|---|
| suspectAccount | fn | 50100234567812 | - | 50100234567812 | **asr**: value not in the transcript |
