# Turant pipeline eval: dev4_te_71b

Generated 2026-11-29T02:02:39.876Z. Extractor: `..\prototype\src\lib\extract.ts`. 280 cases, 32 ASR transcripts scored.
Speech: edge-tts Indian neural voices (2 per language, 3 for en) -> 16 kHz mono -> optional synthetic noise -> local Whisper large-v3-turbo (int8, OpenVINO) with the language token forced -> `extractFields` / `interpret` / `parseCorrection`. Fixed clock: Sat Nov 21 2026 12:00:00 GMT+0530 (India Standard Time).

## Headline

| Input | Runs | Case fully correct % | Unambiguous-only % | Field P | Field R | Field F1 | WER % | CER % |
|---|---|---|---|---|---|---|---|---|
| Reference text (perfect ASR) | 280 | 100.0 | 100.0 | 100.0 | 100.0 | 100.0 | - | - |
| ASR clean, normal rate | 0 | - | - | - | - | - | - | - |
| ASR noise 15 dB | 0 | - | - | - | - | - | - | - |
| ASR noise 5 dB | 0 | - | - | - | - | - | - | - |
| ASR rate -15% / +15% | 0 | - | - | - | - | - | - | - |
| ASR all (forced language) | 32 | 46.9 | 46.9 | 96.5 | 82.0 | 88.6 | 34.7 | 24.8 |

**Ceiling for extract.ts work alone** (every `extractor` and `extractor_form` error below fixed, ASR unchanged): -% of clean runs and 65.6% of all runs fully correct. Per language (clean): hi -%, en -%, bn -%, ta -%, te -%, mr -%, kn -%. The rest needs ASR changes.

"Case fully correct": every expected field right and nothing spurious. Field P/R/F1 are micro-averaged over all fields (a wrong value counts as both a false positive and a false negative). WER/CER are against the native-script reference after light normalisation; Whisper's choice of digits vs number words and Latin vs native script inflates them, so read WER as relative, not absolute.

## Per field

| Field | Support | Ref P | Ref R | Ref F1 | ASR-clean P | ASR-clean R | ASR-clean F1 | ASR-all F1 |
|---|---|---|---|---|---|---|---|---|
| amount | 166 | 100.0 | 100.0 | 100.0 | - | - | - | 92.1 |
| time | 113 | 100.0 | 100.0 | 100.0 | - | - | - | 97.4 |
| scamType | 81 | 100.0 | 100.0 | 100.0 | - | - | - | 74.1 |
| bank | 97 | 100.0 | 100.0 | 100.0 | - | - | - | 100.0 |
| paymentApp | 29 | 100.0 | 100.0 | 100.0 | - | - | - | 100.0 |
| utr | 21 | 100.0 | 100.0 | 100.0 | - | - | - | - |
| suspectUpi | 16 | 100.0 | 100.0 | 100.0 | - | - | - | - |
| suspectPhone | 29 | 100.0 | 100.0 | 100.0 | - | - | - | - |
| suspectAccount | 7 | 100.0 | 100.0 | 100.0 | - | - | - | - |
| intent | 7 | 100.0 | 100.0 | 100.0 | - | - | - | - |
| **micro** | 566 | 100.0 | 100.0 | 100.0 | - | - | - | 88.6 |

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
| clean | 16 | 50.0 | 88.2 | 33.3 | 24.5 |
| fast null dB | 4 | 50.0 | 92.3 | 21.3 | 15.7 |
| phone8k null dB | 4 | 25.0 | 80.0 | 47.7 | 35.8 |
| pink10 10 dB | 4 | 50.0 | 92.3 | 27.9 | 17.9 |
| slow null dB | 4 | 50.0 | 90.0 | 46.2 | 34.1 |

| SNR (clean = all base clips) | Runs | Fully correct % | Field F1 | WER % |
|---|---|---|---|---|
| clean | 28 | 46.4 | 88.1 | 35.7 |
| 10 dB | 4 | 50.0 | 92.3 | 27.9 |

| Voice (clean, normal rate) | Runs | Fully correct % | Field F1 | WER % | CER % |
|---|---|---|---|---|---|

| Rate (clean) | Runs | Fully correct % | Field F1 | WER % |
|---|---|---|---|---|
| +0% | 16 | 50.0 | 88.2 | 33.3 |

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
| all forced-language runs | 19 | 12 (63%) | 7 (37%) | 0 (0%) | 0 |
| clean | 17 | 11 (65%) | 6 (35%) | 0 (0%) | 0 |
| 10 dB | 2 | 1 (50%) | 1 (50%) | 0 (0%) | 0 |

| Field | Errors | asr | extractor_form | extractor |
|---|---|---|---|---|
| scamType | 7 | 4 | 3 | 0 |
| suspectUpi | 4 | 4 | 0 | 0 |
| utr | 4 | 2 | 2 | 0 |
| amount | 3 | 2 | 1 | 0 |
| time | 1 | 0 | 1 | 0 |

| Lang | Errors | asr | extractor_form | extractor |
|---|---|---|---|---|
| te | 19 | 12 | 7 | 0 |

## Biggest failure clusters (field x language x cause)

| # | Field | Lang | Cause | Outcome | Runs broken | Cases |
|---|---|---|---|---|---|---|
| 1 | suspectUpi | te | asr | fn | 4 | te-10 |
| 2 | scamType | te | extractor_form | fn | 3 | te-08 |
| 3 | scamType | te | asr | fn | 3 | te-16 |
| 4 | amount | te | asr | wrong | 2 | te-06 |
| 5 | utr | te | asr | fn | 2 | te-14 |
| 6 | utr | te | extractor_form | fn | 2 | te-14 |
| 7 | scamType | te | asr | fp | 1 | te-10 |
| 8 | time | te | extractor_form | fn | 1 | te-12 |
| 9 | amount | te | extractor_form | fn | 1 | te-16 |

## Worst 40 failures

Ranked by the share of a case's ASR runs (all voices, noise, rates) that are not fully correct, at most 6 per language. Transcript shown is one failing run (clean run first where possible).

### 1. te-10 (story) - fails 100% of 4 runs

- Reference: UPI ID rahul dot kyc at ybl కి ఎనిమిది వేల రూపాయలు పంపాను, ఇరవై నిమిషాల క్రితం
- Transcript (`te-10__EmmaDev4__r0__te`): యూపీఐ ఐడి రాహుల్ డాట్ కే వైసీఎల్ వైబ్లీకి ఎనిమిది వేల రూపాయలు పంపాను ఇరవై నిమిషాల క్రితం

| Field | Outcome | Expected | Got (ASR) | Got (reference) | Diagnosis |
|---|---|---|---|---|---|
| suspectUpi | fn | rahul.kyc@ybl | - | rahul.kyc@ybl | **asr**: value not in the transcript |

### 2. te-14 (story) - fails 100% of 4 runs

- Reference: UPI రిఫరెన్స్ నంబర్ 4 0 3 2 1 8 7 6 5 4 3 2, ఐదు వేల రూపాయలు పోయాయి
- Transcript (`te-14__EmmaDev4__r0__te`): యూపీఐ రిఫరెన్స్ నంబర్ నాలుగు సున్నా మూడు రెండు వంటి గంట ఎనిమిది ఏడు ఆరు ఐదు నాలుగు మూడు రెండు ఐదు వేల రూపాయలు పోయాయి

| Field | Outcome | Expected | Got (ASR) | Got (reference) | Diagnosis |
|---|---|---|---|---|---|
| utr | fn | 403218765432 | - | 403218765432 | **asr**: value not in the transcript |

### 3. te-16 (story) - fails 75% of 4 runs

- Reference: నా account నుండి 20,000 rupees debit అయిపోయాయి, ICICI bank, ఒక గంట క్రితం customer care కి కాల్ చేశాను
- Transcript (`te-16__WilliamDev4__r0__te`): నా అక్కడ నుండి ఇరవై వేల రుపీస్ డెబిట్ అయిపోయాయి ఐసిఐసిఐ బ్యాంక్ ఒక గంట క్రితం కస్టమర్ కి కాల్ చేశాను

| Field | Outcome | Expected | Got (ASR) | Got (reference) | Diagnosis |
|---|---|---|---|---|---|
| amount | fn | 20000 | - | 20000 | **extractor_form**: value is in the transcript but not parsed |
| scamType | fn | fake_customer_care | - | fake_customer_care | **asr**: ASR lost/changed: customer care |

### 4. te-08 (story) - fails 75% of 4 runs

- Reference: ఒక వీడియో కాల్ వచ్చింది, రికార్డ్ చేసి ఇప్పుడు బ్లాక్‌మెయిల్ చేస్తున్నారు, పేటీఎం ద్వారా పదిహేను వేల రూపాయలు ఇచ్చేశాను
- Transcript (`te-08__WilliamDev4__r0__te`): ఒక వీడియో కాల్ వచ్చింది రికార్డు చేసి ఇప్పుడు బ్లాక్ మెయిల్ చేస్తున్నారు పేటీఎం ద్వారా పదిహేను వేల రూపాయలు ఇచ్చేశాను

| Field | Outcome | Expected | Got (ASR) | Got (reference) | Diagnosis |
|---|---|---|---|---|---|
| scamType | fn | sextortion | - | sextortion | **extractor_form**: key words survive (బ్లాక్‌మెయిల్) but the extractor fails |

### 5. te-06 (story) - fails 50% of 4 runs

- Reference: టెలిగ్రామ్‌లో పార్ట్ టైమ్ జాబ్ టాస్క్‌లు ఇచ్చారు, తర్వాత ఇన్వెస్ట్ చేయమన్నారు, నేను నలభై ఏడు వేల రూపాయలు పెట్టాను, కోటక్ బ్యాంక్ నుండి
- Transcript (`te-06__AvaDev4__r0__te`): టెలిగ్రాన్లో పార్క్ టైమ్ జామ్ టాస్క్లు ఇచ్చారు తర్వాత ఇన్వెస్ట్ చేయమన్నారు నేను నలదే ఏడు వేల రూపాయలు పెట్టాను కోటక్ బ్యాంక్ నుండి

| Field | Outcome | Expected | Got (ASR) | Got (reference) | Diagnosis |
|---|---|---|---|---|---|
| amount | wrong | 47000 | 7000 | 47000 | **asr**: value not in the transcript |

### 6. te-12 (story) - fails 25% of 4 runs

- Reference: రెండున్నర వేల రూపాయలు కట్ అయ్యాయి, అరగంట క్రితం, ఇండియన్ బ్యాంక్
- Transcript (`te-12__AvaDev4__r0__pink10__te`): రెండున్నర వేల రూపాయలు కట్టయ్యాయి అరవంట క్రితం ఇండియన్ బ్యాంక్

| Field | Outcome | Expected | Got (ASR) | Got (reference) | Diagnosis |
|---|---|---|---|---|---|
| time | fn | today 11:30 (30 min ago) | - | today 11:30 (30 min ago) | **extractor_form**: near-spelling variant of: అరగంట |
