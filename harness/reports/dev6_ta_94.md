# Turant pipeline eval: dev6_ta_94

Generated 2026-11-30T15:17:15.589Z. Extractor: `..\prototype\src\lib\extract.ts`. 42 cases, 24 ASR transcripts scored.
Speech: edge-tts Indian neural voices (2 per language, 3 for en) -> 16 kHz mono -> optional synthetic noise -> local Whisper large-v3-turbo (int8, OpenVINO) with the language token forced -> `extractFields` / `interpret` / `parseCorrection`. Fixed clock: Sat Nov 21 2026 12:00:00 GMT+0530 (India Standard Time).

## Headline

| Input | Runs | Case fully correct % | Unambiguous-only % | Field P | Field R | Field F1 | WER % | CER % |
|---|---|---|---|---|---|---|---|---|
| Reference text (perfect ASR) | 42 | 100.0 | 100.0 | 100.0 | 100.0 | 100.0 | - | - |
| ASR clean, normal rate | 0 | - | - | - | - | - | - | - |
| ASR noise 15 dB | 0 | - | - | - | - | - | - | - |
| ASR noise 5 dB | 0 | - | - | - | - | - | - | - |
| ASR rate -15% / +15% | 0 | - | - | - | - | - | - | - |
| ASR all (forced language) | 24 | 45.8 | 45.8 | 94.1 | 80.0 | 86.5 | 34.0 | 10.7 |

**Ceiling for extract.ts work alone** (every `extractor` and `extractor_form` error below fixed, ASR unchanged): -% of clean runs and 66.7% of all runs fully correct. Per language (clean): hi -%, en -%, bn -%, ta -%, te -%, mr -%, kn -%. The rest needs ASR changes.

"Case fully correct": every expected field right and nothing spurious. Field P/R/F1 are micro-averaged over all fields (a wrong value counts as both a false positive and a false negative). WER/CER are against the native-script reference after light normalisation; Whisper's choice of digits vs number words and Latin vs native script inflates them, so read WER as relative, not absolute.

## Per field

| Field | Support | Ref P | Ref R | Ref F1 | ASR-clean P | ASR-clean R | ASR-clean F1 | ASR-all F1 |
|---|---|---|---|---|---|---|---|---|
| amount | 42 | 100.0 | 100.0 | 100.0 | - | - | - | 85.1 |
| time | 28 | 100.0 | 100.0 | 100.0 | - | - | - | 93.8 |
| scamType | 35 | 100.0 | 100.0 | 100.0 | - | - | - | 82.4 |
| bank | 14 | 100.0 | 100.0 | 100.0 | - | - | - | 85.7 |
| paymentApp | 14 | 100.0 | 100.0 | 100.0 | - | - | - | 76.9 |
| utr | 7 | 100.0 | 100.0 | 100.0 | - | - | - | 100.0 |
| suspectUpi | 0 | - | - | - | - | - | - | - |
| suspectPhone | 0 | - | - | - | - | - | - | - |
| suspectAccount | 0 | - | - | - | - | - | - | - |
| intent | 0 | - | - | - | - | - | - | - |
| **micro** | 140 | 100.0 | 100.0 | 100.0 | - | - | - | 86.5 |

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
| clean | 12 | 41.7 | 84.9 | 33.5 | 9.4 |
| fast null dB | 3 | 33.3 | 90.0 | 38.7 | 9.2 |
| phone8k null dB | 3 | 66.7 | 88.9 | 36.8 | 11.5 |
| pink10 10 dB | 3 | 33.3 | 84.2 | 35.5 | 18.4 |
| slow null dB | 3 | 66.7 | 88.9 | 27.9 | 9.3 |

| SNR (clean = all base clips) | Runs | Fully correct % | Field F1 | WER % |
|---|---|---|---|---|
| clean | 21 | 47.6 | 86.8 | 33.8 |
| 10 dB | 3 | 33.3 | 84.2 | 35.5 |

| Voice (clean, normal rate) | Runs | Fully correct % | Field F1 | WER % | CER % |
|---|---|---|---|---|---|

| Rate (clean) | Runs | Fully correct % | Field F1 | WER % |
|---|---|---|---|---|
| +0% | 12 | 41.7 | 84.9 | 33.5 |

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
| all forced-language runs | 16 | 11 (69%) | 5 (31%) | 0 (0%) | 0 |
| clean | 13 | 8 (62%) | 5 (38%) | 0 (0%) | 0 |
| 10 dB | 3 | 3 (100%) | 0 (0%) | 0 (0%) | 0 |

| Field | Errors | asr | extractor_form | extractor |
|---|---|---|---|---|
| scamType | 6 | 5 | 1 | 0 |
| amount | 4 | 4 | 0 | 0 |
| paymentApp | 3 | 2 | 1 | 0 |
| bank | 2 | 0 | 2 | 0 |
| time | 1 | 0 | 1 | 0 |

| Lang | Errors | asr | extractor_form | extractor |
|---|---|---|---|---|
| ta | 16 | 11 | 5 | 0 |

## Biggest failure clusters (field x language x cause)

| # | Field | Lang | Cause | Outcome | Runs broken | Cases |
|---|---|---|---|---|---|---|
| 1 | scamType | ta | asr | fn | 5 | d6ta-02 d6ta-03 |
| 2 | amount | ta | asr | wrong | 3 | d6ta-01 d6ta-03 |
| 3 | paymentApp | ta | asr | fn | 2 | d6ta-03 d6ta-04 |
| 4 | bank | ta | extractor_form | fn | 2 | d6ta-06 |
| 5 | time | ta | extractor_form | wrong | 1 | d6ta-01 |
| 6 | amount | ta | asr | fn | 1 | d6ta-02 |
| 7 | paymentApp | ta | extractor_form | fn | 1 | d6ta-04 |
| 8 | scamType | ta | extractor_form | fn | 1 | d6ta-06 |

## Worst 40 failures

Ranked by the share of a case's ASR runs (all voices, noise, rates) that are not fully correct, at most 6 per language. Transcript shown is one failing run (clean run first where possible).

### 1. d6ta-02 (story) - fails 100% of 4 runs

- Reference: வாட்ஸ்அப்ல வீடியோ லைக் பண்ற பார்ட் டைம் வேலை கொடுத்தாங்க, அப்புறம் பணம் கட்ட சொன்னாங்க, என் பேங்க் ஆஃப் பரோடா அக்கவுண்ட்ல இருந்து அறுபத்திரண்டாயிரம் ரூபாய் போச்சு
- Transcript (`d6ta-02__VivienneDev6__r0__ta`): வாட்ஸ்அப்பில் வீடியோ பண்பாட்டை வேலை கொடுத்தாங்க அப்புறம் பணம் கட்ட சொன்னாங்க என் பெங்கா பரோடா அக்கவுண்டில் இருந்து அறுபத்து இரண்டாயிரம் ரூபாய் போச்சு

| Field | Outcome | Expected | Got (ASR) | Got (reference) | Diagnosis |
|---|---|---|---|---|---|
| scamType | fn | investment_task | - | investment_task | **asr**: ASR lost/changed: பார்ட் டைம் |

### 2. d6ta-01 (story) - fails 75% of 4 runs

- Reference: பழைய சோபாவை ஆன்லைன்ல விக்கப் போனேன், வாங்குறவர் பணம் அனுப்ப க்யூஆர் கோட் அனுப்பினார், ஸ்கேன் பண்ணதும் முந்தாநாள் மதியம் என் அக்கவுண்ட்ல இருந்து எட்டாயிரத்து எழுநூற்று ஐம்பது ரூபாய் போயிடுச்சு
- Transcript (`d6ta-01__VivienneDev6__r0__slow__ta`): பழைய சோபாவை ஆன்லைன்ல விக்க போனேன் வாங்குறவர் பணம் அனுப்பியார் கோட் அனுப்பினார் ஸ்கேன் பண்ணதும் முந்தாநாள் மதியம் என் அக்கவுண்டில் இருந்து எட்டாயிரத்துக்கும் ஐம்பது ரூபாய் போயிடுச்சு

| Field | Outcome | Expected | Got (ASR) | Got (reference) | Diagnosis |
|---|---|---|---|---|---|
| amount | wrong | 8750 | 50 | 8750 | **asr**: value not in the transcript |

### 3. d6ta-06 (story) - fails 75% of 4 runs

- Reference: என் கிரெடிட் கார்டு பாயிண்ட்ஸ் முடிஞ்சிடும்னு ஒருத்தர் சொன்னார், நான் ஓடிபி சொல்லிட்டேன், மூணு நாளைக்கு முன்னாடி என் கோட்டக் கார்டுல இருந்து ஒரு லட்சத்து பதினைந்தாயிரம் ரூபாய் போச்சு
- Transcript (`d6ta-06__VivienneDev6__r0__ta`): என் கிரெடிட் கார்டு பாயிண்ட்ஸ் முடிஞ்சிடும்னு ஒருத்தர் சொன்னார் நான் ஓடிப்பு சொல்லிட்டேன் மூன்று நாளைக்கு முன்னாடி என் கூட்டக் காட்டில் இருந்து ஒரு லட்சத்து பதினைந்தாயிரம் ரூபாய் போச்சு

| Field | Outcome | Expected | Got (ASR) | Got (reference) | Diagnosis |
|---|---|---|---|---|---|
| bank | fn | Kotak Mahindra Bank | - | Kotak Mahindra Bank | **extractor_form**: near-spelling variant of: கோட்டக் |

### 4. d6ta-04 (story) - fails 50% of 4 runs

- Reference: ஒரு பொண்ணு கால் பண்ணி தவறுதலா என் போன்பே-க்கு ஐயாயிரம் ரூபாய் அனுப்பிட்டேன்னு சொன்னாங்க, நான் நேத்து காலைல பத்து மணிக்கு திருப்பி அனுப்பிட்டேன்
- Transcript (`d6ta-04__RemyDev6__r0__ta`): ஒரு பொண்ணு கால் பண்ணி தவறுதலா என் போன் பைக்கு ஐயாயிரம் ரூபாய் அனுப்பிட்டேன் சொன்னாங்க நான் நேத்து காலைல பத்து மணிக்கு திருப்பி அனுப்பிட்டேன்

| Field | Outcome | Expected | Got (ASR) | Got (reference) | Diagnosis |
|---|---|---|---|---|---|
| paymentApp | fn | PhonePe | - | PhonePe | **extractor_form**: near-spelling variant of: போன்பே-க்கு |

### 5. d6ta-03 (story) - fails 25% of 4 runs

- Reference: சாப்பாடு ஆர்டர் ரீஃபண்ட் வரல, கூகுள்ல கஸ்டமர் கேர் நம்பர் தேடி கால் பண்ணேன், ஒரு ஆப் இன்ஸ்டால் பண்ண சொன்னாங்க, அரை மணி நேரத்துக்கு முன்னாடி பேடிஎம் மூலமா பதினாலாயிரத்து தொள்ளாயிரத்து தொண்ணூத்தொன்பது ரூபாய் போச்சு
- Transcript (`d6ta-03__RemyDev6__r0__ta`): சாப்பாடு ஆர்டர் ரியன் வரல கூகுள் கஸ்டமர் நம்பர் தேடி கால் பண்ணேன் இன்ஸ்டால் பண்ண சொன்னாங்க அறை மணி நேரத்துக்கு முன்னாடி பேடிய மூலம் பதினாலாயிரம் தொள்ளாயிரத்து தொண்ணூத்தி ஒன்பது ரூபாய் போச்சு

| Field | Outcome | Expected | Got (ASR) | Got (reference) | Diagnosis |
|---|---|---|---|---|---|
| amount | wrong | 14999 | 9 | 14999 | **asr**: value not in the transcript |
| scamType | fn | fake_customer_care | - | fake_customer_care | **asr**: ASR lost/changed: கேர் |
| paymentApp | fn | Paytm | - | Paytm | **asr**: ASR lost/changed: பேடிஎம் |
