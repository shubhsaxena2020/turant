# Turant pipeline eval: dev7_te_84

Generated 2026-11-29T18:28:36.603Z. Extractor: `..\prototype\src\lib\extract.ts`. 42 cases, 24 ASR transcripts scored.
Speech: edge-tts Indian neural voices (2 per language, 3 for en) -> 16 kHz mono -> optional synthetic noise -> local Whisper large-v3-turbo (int8, OpenVINO) with the language token forced -> `extractFields` / `interpret` / `parseCorrection`. Fixed clock: Sat Nov 21 2026 12:00:00 GMT+0530 (India Standard Time).

## Headline

| Input | Runs | Case fully correct % | Unambiguous-only % | Field P | Field R | Field F1 | WER % | CER % |
|---|---|---|---|---|---|---|---|---|
| Reference text (perfect ASR) | 42 | 66.7 | 66.7 | 98.4 | 85.7 | 91.6 | - | - |
| ASR clean, normal rate | 0 | - | - | - | - | - | - | - |
| ASR noise 15 dB | 0 | - | - | - | - | - | - | - |
| ASR noise 5 dB | 0 | - | - | - | - | - | - | - |
| ASR rate -15% / +15% | 0 | - | - | - | - | - | - | - |
| ASR all (forced language) | 24 | 41.7 | 41.7 | 94.3 | 78.6 | 85.7 | 18.2 | 3.4 |

**Ceiling for extract.ts work alone** (every `extractor` and `extractor_form` error below fixed, ASR unchanged): -% of clean runs and 75.0% of all runs fully correct. Per language (clean): hi -%, en -%, bn -%, ta -%, te -%, mr -%, kn -%. The rest needs ASR changes.

"Case fully correct": every expected field right and nothing spurious. Field P/R/F1 are micro-averaged over all fields (a wrong value counts as both a false positive and a false negative). WER/CER are against the native-script reference after light normalisation; Whisper's choice of digits vs number words and Latin vs native script inflates them, so read WER as relative, not absolute.

## Per field

| Field | Support | Ref P | Ref R | Ref F1 | ASR-clean P | ASR-clean R | ASR-clean F1 | ASR-all F1 |
|---|---|---|---|---|---|---|---|---|
| amount | 42 | 97.6 | 97.6 | 97.6 | - | - | - | 83.3 |
| time | 21 | 95.2 | 95.2 | 95.2 | - | - | - | 100.0 |
| scamType | 35 | 100.0 | 62.9 | 77.2 | - | - | - | 75.0 |
| bank | 21 | 100.0 | 100.0 | 100.0 | - | - | - | 100.0 |
| paymentApp | 14 | 100.0 | 100.0 | 100.0 | - | - | - | 85.7 |
| utr | 0 | - | - | - | - | - | - | - |
| suspectUpi | 7 | 100.0 | 14.3 | 25.0 | - | - | - | - |
| suspectPhone | 7 | 100.0 | 100.0 | 100.0 | - | - | - | 100.0 |
| suspectAccount | 0 | - | - | - | - | - | - | - |
| intent | 0 | - | - | - | - | - | - | - |
| **micro** | 147 | 98.4 | 85.7 | 91.6 | - | - | - | 85.7 |

## Per language

| Lang | Ref fully correct % | ASR-clean fully correct % | ASR 5 dB fully correct % | Ref F1 | ASR-clean F1 | WER % | CER % | ID digits kept in transcript % |
|---|---|---|---|---|---|---|---|---|
| hi | 66.7 | - | - | 92.3 | - | - | - | - (n=0) |
| en | 83.3 | - | - | 97.6 | - | - | - | - (n=0) |
| bn | 66.7 | - | - | 92.3 | - | - | - | - (n=0) |
| ta | 50.0 | - | - | 82.1 | - | - | - | - (n=0) |
| te | 66.7 | - | - | 92.3 | - | - | - | - (n=0) |
| mr | 66.7 | - | - | 92.3 | - | - | - | - (n=0) |
| kn | 66.7 | - | - | 92.3 | - | - | - | - (n=0) |

Per-language, per-field F1 (reference text / ASR clean):

| Lang | amount | time | scamType | bank | paymentApp | utr | suspectUpi | suspectPhone | suspectAccount |
|---|---|---|---|---|---|---|---|---|---|
| hi | 100.0 / - | 100.0 / - | 75.0 / - | 100.0 / - | 100.0 / - |  | - / - | 100.0 / - |  |
| en | 100.0 / - | 100.0 / - | 88.9 / - | 100.0 / - | 100.0 / - |  | 100.0 / - | 100.0 / - |  |
| bn | 100.0 / - | 100.0 / - | 75.0 / - | 100.0 / - | 100.0 / - |  | - / - | 100.0 / - |  |
| ta | 83.3 / - | 66.7 / - | 75.0 / - | 100.0 / - | 100.0 / - |  | - / - | 100.0 / - |  |
| te | 100.0 / - | 100.0 / - | 75.0 / - | 100.0 / - | 100.0 / - |  | - / - | 100.0 / - |  |
| mr | 100.0 / - | 100.0 / - | 75.0 / - | 100.0 / - | 100.0 / - |  | - / - | 100.0 / - |  |
| kn | 100.0 / - | 100.0 / - | 75.0 / - | 100.0 / - | 100.0 / - |  | - / - | 100.0 / - |  |

## Noise, voice, speaking rate

| Condition | Runs | Fully correct % | Field F1 | WER % | CER % |
|---|---|---|---|---|---|
| clean | 12 | 41.7 | 85.7 | 18.2 | 3.0 |
| fast null dB | 3 | 33.3 | 77.8 | 26.8 | 5.1 |
| phone8k null dB | 3 | 0.0 | 80.0 | 12.0 | 3.2 |
| pink10 10 dB | 3 | 66.7 | 88.9 | 29.6 | 5.3 |
| slow null dB | 3 | 66.7 | 95.2 | 5.3 | 1.5 |

| SNR (clean = all base clips) | Runs | Fully correct % | Field F1 | WER % |
|---|---|---|---|---|
| clean | 21 | 38.1 | 85.3 | 16.6 |
| 10 dB | 3 | 66.7 | 88.9 | 29.6 |

| Voice (clean, normal rate) | Runs | Fully correct % | Field F1 | WER % | CER % |
|---|---|---|---|---|---|

| Rate (clean) | Runs | Fully correct % | Field F1 | WER % |
|---|---|---|---|---|
| +0% | 12 | 41.7 | 85.7 | 18.2 |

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
| all forced-language runs | 18 | 6 (33%) | 0 (0%) | 12 (67%) | 4 |
| clean | 16 | 6 (38%) | 0 (0%) | 10 (63%) | 3 |
| 10 dB | 2 | 0 (0%) | 0 (0%) | 2 (100%) | 1 |

| Field | Errors | asr | extractor_form | extractor |
|---|---|---|---|---|
| scamType | 8 | 0 | 0 | 8 |
| amount | 4 | 4 | 0 | 0 |
| suspectUpi | 4 | 0 | 0 | 4 |
| paymentApp | 2 | 2 | 0 | 0 |

| Lang | Errors | asr | extractor_form | extractor |
|---|---|---|---|---|
| te | 18 | 6 | 0 | 12 |

## Biggest failure clusters (field x language x cause)

| # | Field | Lang | Cause | Outcome | Runs broken | Cases |
|---|---|---|---|---|---|---|
| 1 | scamType | te | extractor | fn | 8 | d7te-01 d7te-06 |
| 2 | amount | te | asr | wrong | 4 | d7te-02 d7te-05 |
| 3 | suspectUpi | te | extractor | fn | 4 | d7te-06 |
| 4 | paymentApp | te | asr | fn | 2 | d7te-03 |

## Worst 40 failures

Ranked by the share of a case's ASR runs (all voices, noise, rates) that are not fully correct, at most 6 per language. Transcript shown is one failing run (clean run first where possible).

### 1. d7te-06 (story) - fails 100% of 4 runs, also fails on reference text

- Reference: కరెంట్ బిల్లు కట్టడానికి హెల్ప్‌లైన్ నంబర్‌కి కాల్ చేశాను, వాళ్ళు యూపీఐ ఐడీ రాహుల్ డాట్ బిల్ ఎట్ వై బి ఎల్ అని చెప్పారు, నేను మూడు వేల ఆరు వందల రూపాయలు పంపాను
- Transcript (`d7te-06__AvaDev7__r0__te`): కరెంట్ బిల్లు కట్టడానికి హెల్ప్లైన్ నంబర్ కి కాల్ చేశాను వాళ్ళు యూపీఏ ఐడీ రాహు బిల్ ఎట్ వైబిఎల్ అని చెప్పారు నేను మూడు వేల ఆరు వందల రూపాయలు పంపాను

| Field | Outcome | Expected | Got (ASR) | Got (reference) | Diagnosis |
|---|---|---|---|---|---|
| scamType | fn | fake_customer_care | - | - | **extractor**: fails on the reference text too (fn) |
| suspectUpi | fn | rahul.bill@ybl | - | - | **extractor**: fails on the reference text too (fn); ASR also lost the value |

### 2. d7te-01 (story) - fails 100% of 4 runs, also fails on reference text

- Reference: నిన్న రాత్రి పదకొండు గంటలకు ఒక అమ్మాయి వీడియో కాల్ చేసి రికార్డ్ చేసి వైరల్ చేస్తానని బెదిరించింది, నేను గూగుల్ పే ద్వారా పన్నెండు వేల ఐదు వందల రూపాయలు పంపాను
- Transcript (`d7te-01__AvaDev7__r0__te`): నిన్న రాత్రి పదకొండు గంటలకు ఒక అమ్మాయి వీడియో కాల్ చేసి రికార్డు చేసి వైరల్ చేస్తానని బెదిరించింది నేను గూగుల్ పే ద్వారా పన్నెండు వేల ఐదు వందల రూపాయలు పంపాను

| Field | Outcome | Expected | Got (ASR) | Got (reference) | Diagnosis |
|---|---|---|---|---|---|
| scamType | fn | sextortion | - | - | **extractor**: fails on the reference text too (fn) |

### 3. d7te-02 (story) - fails 50% of 4 runs

- Reference: పాన్ కార్డు అప్డేట్ చేయకపోతే అకౌంట్ బ్లాక్ అవుతుందని మెసేజ్ వచ్చింది, లింక్ ఓపెన్ చేశాను, మూడు గంటల క్రితం నా పంజాబ్ నేషనల్ బ్యాంక్ అకౌంట్ నుండి నలభై ఎనిమిది వేల రూపాయలు పోయాయి
- Transcript (`d7te-02__AvaDev7__r0__te`): పాన్ కార్డు అప్ డేట్ చేయకపోతే అకౌంట్ బ్లాక్ అవుతుందని మెసేజ్ వచ్చింది లింక్ ఓపెన్ చేశాను మూడు గంటల క్రితం నా పంజాబ్ నేషనల్ బ్యాంక్ అకౌంట్ నుండి నలదే ఎనిమిది వేల రూపాయలు పోయాయి

| Field | Outcome | Expected | Got (ASR) | Got (reference) | Diagnosis |
|---|---|---|---|---|---|
| amount | wrong | 48000 | 8000 | 48000 | **asr**: value not in the transcript |

### 4. d7te-03 (story) - fails 50% of 4 runs

- Reference: కరెంట్ ఆఫీస్ నుండి అని ఒకతను తొమ్మిది నాలుగు ఐదు ఆరు ఒకటి రెండు మూడు సున్నా ఏడు ఎనిమిది నుండి కాల్ చేశాడు, నేను ఫోన్ పే ద్వారా ఏడు వేల రెండు వందల రూపాయలు పంపాను
- Transcript (`d7te-03__HyunsuDev7__r0__te`): కరెంట్ ఆఫీస్ నుండి అని ఒకతను తొమ్మిది నాలుగు ఐదు ఆరు ఒకటి రెండు మూడు సున్నా ఏడు ఎనిమిది నుండి కాల్ చేశాడు నేను ఫోన్ పై ద్వారా ఏడు వేల రెండు వందల రూపాయలు పంపాను

| Field | Outcome | Expected | Got (ASR) | Got (reference) | Diagnosis |
|---|---|---|---|---|---|
| paymentApp | fn | PhonePe | - | PhonePe | **asr**: ASR lost/changed: పే |

### 5. d7te-05 (story) - fails 50% of 4 runs

- Reference: ఈ రోజు ఉదయం తొమ్మిదింపావుకు ఒక డెలివరీ అతను పార్సెల్ కోసం ఓటీపీ అడిగాడు, చెప్పగానే నా యాక్సిస్ బ్యాంక్ అకౌంట్ నుండి తొమ్మిది వందల తొంభై తొమ్మిది రూపాయలు పోయాయి
- Transcript (`d7te-05__AvaDev7__r0__te`): ఈరోజు ఉదయం తొమ్మిది పాలకు ఒక డెలివరీ అతను పార్సిల్ కోసం ఓటీపీ అడిగాడు చెప్పగానే యాక్సిస్ బ్యాంక్ అకౌంట్ నుండి తొమ్మిది వందల తొమ్మిది రూపాయలు పోయాయి

| Field | Outcome | Expected | Got (ASR) | Got (reference) | Diagnosis |
|---|---|---|---|---|---|
| amount | wrong | 999 | 909 | 999 | **asr**: value not in the transcript |
