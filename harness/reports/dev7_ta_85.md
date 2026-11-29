# Turant pipeline eval: dev7_ta_85

Generated 2026-11-29T19:24:41.443Z. Extractor: `..\prototype\src\lib\extract.ts`. 42 cases, 24 ASR transcripts scored.
Speech: edge-tts Indian neural voices (2 per language, 3 for en) -> 16 kHz mono -> optional synthetic noise -> local Whisper large-v3-turbo (int8, OpenVINO) with the language token forced -> `extractFields` / `interpret` / `parseCorrection`. Fixed clock: Sat Nov 21 2026 12:00:00 GMT+0530 (India Standard Time).

## Headline

| Input | Runs | Case fully correct % | Unambiguous-only % | Field P | Field R | Field F1 | WER % | CER % |
|---|---|---|---|---|---|---|---|---|
| Reference text (perfect ASR) | 42 | 85.7 | 85.7 | 100.0 | 95.9 | 97.9 | - | - |
| ASR clean, normal rate | 0 | - | - | - | - | - | - | - |
| ASR noise 15 dB | 0 | - | - | - | - | - | - | - |
| ASR noise 5 dB | 0 | - | - | - | - | - | - | - |
| ASR rate -15% / +15% | 0 | - | - | - | - | - | - | - |
| ASR all (forced language) | 24 | 8.3 | 8.3 | 95.1 | 69.0 | 80.0 | 35.7 | 12.1 |

**Ceiling for extract.ts work alone** (every `extractor` and `extractor_form` error below fixed, ASR unchanged): -% of clean runs and 37.5% of all runs fully correct. Per language (clean): hi -%, en -%, bn -%, ta -%, te -%, mr -%, kn -%. The rest needs ASR changes.

"Case fully correct": every expected field right and nothing spurious. Field P/R/F1 are micro-averaged over all fields (a wrong value counts as both a false positive and a false negative). WER/CER are against the native-script reference after light normalisation; Whisper's choice of digits vs number words and Latin vs native script inflates them, so read WER as relative, not absolute.

## Per field

| Field | Support | Ref P | Ref R | Ref F1 | ASR-clean P | ASR-clean R | ASR-clean F1 | ASR-all F1 |
|---|---|---|---|---|---|---|---|---|
| amount | 42 | 100.0 | 100.0 | 100.0 | - | - | - | 82.6 |
| time | 21 | 100.0 | 100.0 | 100.0 | - | - | - | 100.0 |
| scamType | 35 | 100.0 | 100.0 | 100.0 | - | - | - | 78.8 |
| bank | 21 | 100.0 | 100.0 | 100.0 | - | - | - | 80.0 |
| paymentApp | 14 | 100.0 | 100.0 | 100.0 | - | - | - | 85.7 |
| utr | 0 | - | - | - | - | - | - | - |
| suspectUpi | 7 | 100.0 | 14.3 | 25.0 | - | - | - | - |
| suspectPhone | 7 | 100.0 | 100.0 | 100.0 | - | - | - | - |
| suspectAccount | 0 | - | - | - | - | - | - | - |
| intent | 0 | - | - | - | - | - | - | - |
| **micro** | 147 | 100.0 | 95.9 | 97.9 | - | - | - | 80.0 |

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
| clean | 12 | 16.7 | 83.3 | 34.4 | 11.9 |
| fast null dB | 3 | 0.0 | 82.4 | 37.9 | 11.8 |
| phone8k null dB | 3 | 0.0 | 80.0 | 39.1 | 12.7 |
| pink10 10 dB | 3 | 0.0 | 70.6 | 45.5 | 16.4 |
| slow null dB | 3 | 0.0 | 73.7 | 26.1 | 7.9 |

| SNR (clean = all base clips) | Runs | Fully correct % | Field F1 | WER % |
|---|---|---|---|---|
| clean | 21 | 9.5 | 81.3 | 34.4 |
| 10 dB | 3 | 0.0 | 70.6 | 45.5 |

| Voice (clean, normal rate) | Runs | Fully correct % | Field F1 | WER % | CER % |
|---|---|---|---|---|---|

| Rate (clean) | Runs | Fully correct % | Field F1 | WER % |
|---|---|---|---|---|
| +0% | 12 | 16.7 | 83.3 | 34.4 |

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
| all forced-language runs | 26 | 17 (65%) | 5 (19%) | 4 (15%) | 4 |
| clean | 22 | 14 (64%) | 5 (23%) | 3 (14%) | 3 |
| 10 dB | 4 | 3 (75%) | 0 (0%) | 1 (25%) | 1 |

| Field | Errors | asr | extractor_form | extractor |
|---|---|---|---|---|
| scamType | 7 | 3 | 4 | 0 |
| amount | 5 | 5 | 0 | 0 |
| suspectPhone | 4 | 4 | 0 | 0 |
| bank | 4 | 4 | 0 | 0 |
| suspectUpi | 4 | 0 | 0 | 4 |
| paymentApp | 2 | 1 | 1 | 0 |

| Lang | Errors | asr | extractor_form | extractor |
|---|---|---|---|---|
| ta | 26 | 17 | 5 | 4 |

## Biggest failure clusters (field x language x cause)

| # | Field | Lang | Cause | Outcome | Runs broken | Cases |
|---|---|---|---|---|---|---|
| 1 | scamType | ta | extractor_form | fn | 4 | d7ta-02 d7ta-05 |
| 2 | suspectPhone | ta | asr | fn | 4 | d7ta-03 |
| 3 | bank | ta | asr | fn | 4 | d7ta-04 |
| 4 | suspectUpi | ta | extractor | fn | 4 | d7ta-06 |
| 5 | amount | ta | asr | wrong | 3 | d7ta-01 d7ta-02 d7ta-05 |
| 6 | scamType | ta | asr | fn | 3 | d7ta-02 d7ta-06 |
| 7 | amount | ta | asr | fn | 2 | d7ta-01 |
| 8 | paymentApp | ta | asr | fn | 1 | d7ta-03 |
| 9 | paymentApp | ta | extractor_form | fn | 1 | d7ta-03 |

## Worst 40 failures

Ranked by the share of a case's ASR runs (all voices, noise, rates) that are not fully correct, at most 6 per language. Transcript shown is one failing run (clean run first where possible).

### 1. d7ta-03 (story) - fails 100% of 4 runs

- Reference: கரண்ட் ஆபீஸ்ல இருந்துன்னு சொல்லி ஒருத்தர் ஒன்பது நான்கு ஐந்து ஆறு ஒன்று இரண்டு மூன்று பூஜ்யம் ஏழு எட்டு நம்பர்ல இருந்து கால் பண்ணார், நான் போன்பே மூலமா ஏழாயிரத்து இருநூறு ரூபாய் அனுப்பினேன்
- Transcript (`d7ta-03__AvaDev7__r0__ta`): கருந்த ஆபீஸ் இருந்துன்னு சொல்லிவிட்டார் உண்பது நான்கு ஐந்து ஆறு ஒன்று இரண்டு மூன்று பூஷ்யம் ஏழு எட்டு நம்பர் இருந்து கால் பண்ணார் நான் போன்பே மூலமா ஏழாயிரத்து இருநூறு ரூபாய் அனுப்பினேன்

| Field | Outcome | Expected | Got (ASR) | Got (reference) | Diagnosis |
|---|---|---|---|---|---|
| suspectPhone | fn | 9456123078 | - | 9456123078 | **asr**: value not in the transcript |

### 2. d7ta-02 (story) - fails 100% of 4 runs

- Reference: பான் கார்டு அப்டேட் பண்ணலைன்னா அக்கவுண்ட் பிளாக் ஆயிடும்னு மெசேஜ் வந்துச்சு, லிங்க் ஓபன் பண்ணேன், மூணு மணி நேரத்துக்கு முன்னாடி என் பஞ்சாப் நேஷனல் பேங்க் அக்கவுண்ட்ல இருந்து நாற்பத்தெட்டாயிரம் ரூபாய் போயிடுச்சு
- Transcript (`d7ta-02__AvaDev7__r0__ta`): பான் கார்த்து அப்டேட் பண்ணை அக்கவுட் பிளாக் ஆயிடும் மெசேஸ் வந்துச்சு லிங்க் ஓபன் பண்ணேன் மூன்று மணி நேரத்துக்கு முன்னாடி என் பஞ்சாப் நகர் பேனு அக்கவுட் இருந்து நாற்பத்தி எட்டாயிரம் ரூபாய் போயிடுச்சு

| Field | Outcome | Expected | Got (ASR) | Got (reference) | Diagnosis |
|---|---|---|---|---|---|
| scamType | fn | fake_kyc | - | fake_kyc | **asr**: ASR lost/changed: கார்டு |

### 3. d7ta-06 (story) - fails 100% of 4 runs, also fails on reference text

- Reference: கரண்ட் பில் கட்ட ஹெல்ப்லைன் நம்பருக்கு கால் பண்ணேன், அவங்க யூபிஐ ஐடி ராகுல் டாட் பில் அட் ஒய் பி எல்னு சொன்னாங்க, நான் மூவாயிரத்து அறுநூறு ரூபாய் அனுப்பினேன்
- Transcript (`d7ta-06__AvaDev7__r0__ta`): கரண் பில் கட்டர் ஹெல்ப் நம்பருக்கு கால் பண்ணேன் அவங்க யூபிஐ எடி ராகுல் தார்பில் அட்வை பி எல் சொன்னாங்க நான் மூவாயிரத்து அறுநூறு ரூபாய் அனுப்பினேன்

| Field | Outcome | Expected | Got (ASR) | Got (reference) | Diagnosis |
|---|---|---|---|---|---|
| scamType | fn | fake_customer_care | - | fake_customer_care | **asr**: ASR lost/changed: ஹெல்ப்லைன் |
| suspectUpi | fn | rahul.bill@ybl | - | - | **extractor**: fails on the reference text too (fn); ASR also lost the value |

### 4. d7ta-04 (story) - fails 100% of 4 runs

- Reference: டெலிகிராம் டிரேடிங் குரூப்ல பணத்தை டபுள் பண்ணித் தர்றோம்னு சொன்னாங்க, நான் என் எச்டிஎஃப்சி அக்கவுண்ட்ல இருந்து மூணு லட்சத்து எழுபத்தஞ்சாயிரம் ரூபாய் போட்டேன்
- Transcript (`d7ta-04__AvaDev7__r0__ta`): டெலிகிராம் திரையின் குரூப் பணத்தை டபுள் பண்ணி திருட்டும் சொன்னாங்க நான் என் எத்தியேற்றி அக்கா இருந்து மூணு லட்சத்து எழுபத்தி அஞ்சாயிரம் ரூபாய் போட்டேன்

| Field | Outcome | Expected | Got (ASR) | Got (reference) | Diagnosis |
|---|---|---|---|---|---|
| bank | fn | HDFC Bank | - | HDFC Bank | **asr**: ASR lost/changed: எச்டிஎஃப்சி |

### 5. d7ta-01 (story) - fails 75% of 4 runs

- Reference: நேத்து ராத்திரி பதினொரு மணிக்கு ஒரு பெண் வீடியோ கால் பண்ணி ரெக்கார்ட் பண்ணி வைரல் பண்ணுவேன்னு மிரட்டினாங்க, நான் கூகுள் பே மூலமா பன்னிரண்டாயிரத்து ஐநூறு ரூபாய் அனுப்பிட்டேன்
- Transcript (`d7ta-01__AvaDev7__r0__ta`): நேத்து ராத்திரி பதினொரு மணிக்கு ஒரு பெண் வீடியோ கால் பண்ணி ரெக்கார் பண்ணி வைரல் பண்ணுவேன் மிரட்டினான் நான் கூகுள் பே மூலமா பம்பர் ரூபாய் அனுப்பிட்டேன்

| Field | Outcome | Expected | Got (ASR) | Got (reference) | Diagnosis |
|---|---|---|---|---|---|
| amount | fn | 12500 | - | 12500 | **asr**: value not in the transcript |

### 6. d7ta-05 (story) - fails 75% of 4 runs

- Reference: இன்னைக்கு காலையில ஒன்பதே கால் மணிக்கு ஒரு டெலிவரி ஆள் பார்சலுக்கு ஓடிபி கேட்டார், சொன்னதும் என் ஆக்சிஸ் பேங்க் அக்கவுண்ட்ல இருந்து தொள்ளாயிரத்து தொண்ணூற்றொன்பது ரூபாய் போயிடுச்சு
- Transcript (`d7ta-05__AvaDev7__r0__ta`): இன்னைக்கு காலையில உண்பதை கால் மணிக்கு ஒரு டெலிவரி ஆள் பார்சலுக்கு ஓடிப் கேட்டார் சொன்னதும் என் ஆக்சிஸ் பேன் அக்கவுட் இருந்து தொள்ளாயிரத்து தொண்ணூற்று ஒன்பது ரூபாய் போயிடுச்சு

| Field | Outcome | Expected | Got (ASR) | Got (reference) | Diagnosis |
|---|---|---|---|---|---|
| scamType | fn | otp_shared | - | otp_shared | **extractor_form**: near-spelling variant of: ஓடிபி |
