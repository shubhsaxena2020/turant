# Turant pipeline eval: bn_unseen94

Generated 2026-11-30T14:55:15.603Z. Extractor: `..\prototype\src\lib\extract.ts`. 280 cases, 156 ASR transcripts scored, **4 transcripts missing** (run asr.py).
Speech: edge-tts Indian neural voices (2 per language, 3 for en) -> 16 kHz mono -> optional synthetic noise -> local Whisper large-v3-turbo (int8, OpenVINO) with the language token forced -> `extractFields` / `interpret` / `parseCorrection`. Fixed clock: Sat Nov 21 2026 12:00:00 GMT+0530 (India Standard Time).

## Headline

| Input | Runs | Case fully correct % | Unambiguous-only % | Field P | Field R | Field F1 | WER % | CER % |
|---|---|---|---|---|---|---|---|---|
| Reference text (perfect ASR) | 280 | 100.0 | 100.0 | 100.0 | 100.0 | 100.0 | - | - |
| ASR clean, normal rate | 0 | - | - | - | - | - | - | - |
| ASR noise 15 dB | 39 | 46.2 | 46.2 | 91.7 | 68.8 | 78.6 | 50.4 | 41.4 |
| ASR noise 5 dB | 39 | 25.6 | 25.6 | 84.8 | 48.8 | 61.9 | 75.1 | 45.2 |
| ASR rate -15% / +15% | 0 | - | - | - | - | - | - | - |
| ASR all (forced language) | 156 | 39.7 | 39.7 | 89.3 | 62.8 | 73.8 | 54.9 | 36.5 |

**Ceiling for extract.ts work alone** (every `extractor` and `extractor_form` error below fixed, ASR unchanged): -% of clean runs and 42.9% of all runs fully correct. Per language (clean): hi -%, en -%, bn -%, ta -%, te -%, mr -%, kn -%. The rest needs ASR changes.

"Case fully correct": every expected field right and nothing spurious. Field P/R/F1 are micro-averaged over all fields (a wrong value counts as both a false positive and a false negative). WER/CER are against the native-script reference after light normalisation; Whisper's choice of digits vs number words and Latin vs native script inflates them, so read WER as relative, not absolute.

## Per field

| Field | Support | Ref P | Ref R | Ref F1 | ASR-clean P | ASR-clean R | ASR-clean F1 | ASR-all F1 |
|---|---|---|---|---|---|---|---|---|
| amount | 166 | 100.0 | 100.0 | 100.0 | - | - | - | 78.4 |
| time | 113 | 100.0 | 100.0 | 100.0 | - | - | - | 66.1 |
| scamType | 81 | 100.0 | 100.0 | 100.0 | - | - | - | 85.7 |
| bank | 97 | 100.0 | 100.0 | 100.0 | - | - | - | 84.6 |
| paymentApp | 29 | 100.0 | 100.0 | 100.0 | - | - | - | 93.3 |
| utr | 21 | 100.0 | 100.0 | 100.0 | - | - | - | - |
| suspectUpi | 16 | 100.0 | 100.0 | 100.0 | - | - | - | - |
| suspectPhone | 29 | 100.0 | 100.0 | 100.0 | - | - | - | - |
| suspectAccount | 7 | 100.0 | 100.0 | 100.0 | - | - | - | 0.0 |
| intent | 7 | 100.0 | 100.0 | 100.0 | - | - | - | 100.0 |
| **micro** | 566 | 100.0 | 100.0 | 100.0 | - | - | - | 73.8 |

## Per language

| Lang | Ref fully correct % | ASR-clean fully correct % | ASR 5 dB fully correct % | Ref F1 | ASR-clean F1 | WER % | CER % | ID digits kept in transcript % |
|---|---|---|---|---|---|---|---|---|
| hi | 100.0 | - | - | 100.0 | - | - | - | - (n=0) |
| en | 100.0 | - | - | 100.0 | - | - | - | - (n=0) |
| bn | 100.0 | - | 25.6 | 100.0 | - | - | - | - (n=0) |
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
| babble 15 dB | 9 | 44.4 | 85.0 | 51.6 | 60.1 |
| babble 5 dB | 9 | 0.0 | 52.9 | 121.1 | 62.4 |
| clean | 78 | 43.6 | 76.7 | 47.1 | 29.7 |
| pink 15 dB | 11 | 36.4 | 70.3 | 48.3 | 30.8 |
| pink 5 dB | 11 | 27.3 | 54.5 | 65.8 | 40.1 |
| traffic 15 dB | 19 | 52.6 | 79.4 | 50.9 | 35.5 |
| traffic 5 dB | 19 | 36.8 | 71.2 | 52.8 | 36.5 |

| SNR (clean = all base clips) | Runs | Fully correct % | Field F1 | WER % |
|---|---|---|---|---|
| clean | 78 | 43.6 | 76.7 | 47.1 |
| 15 dB | 39 | 46.2 | 78.6 | 50.4 |
| 5 dB | 39 | 25.6 | 61.9 | 75.1 |

| Voice (clean, normal rate) | Runs | Fully correct % | Field F1 | WER % | CER % |
|---|---|---|---|---|---|

| Rate (clean) | Runs | Fully correct % | Field F1 | WER % |
|---|---|---|---|---|
| +0% | 78 | 43.6 | 76.7 | 47.1 |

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
| all forced-language runs | 119 | 108 (91%) | 11 (9%) | 0 (0%) | 0 |
| clean | 53 | 50 (94%) | 3 (6%) | 0 (0%) | 0 |
| 15 dB | 25 | 23 (92%) | 2 (8%) | 0 (0%) | 0 |
| 5 dB | 41 | 35 (85%) | 6 (15%) | 0 (0%) | 0 |

| Field | Errors | asr | extractor_form | extractor |
|---|---|---|---|---|
| amount | 29 | 29 | 0 | 0 |
| time | 25 | 21 | 4 | 0 |
| bank | 16 | 13 | 3 | 0 |
| suspectPhone | 16 | 14 | 2 | 0 |
| scamType | 11 | 10 | 1 | 0 |
| suspectUpi | 8 | 8 | 0 | 0 |
| utr | 8 | 8 | 0 | 0 |
| suspectAccount | 4 | 4 | 0 | 0 |
| paymentApp | 2 | 1 | 1 | 0 |

| Lang | Errors | asr | extractor_form | extractor |
|---|---|---|---|---|
| bn | 119 | 108 | 11 | 0 |

## Biggest failure clusters (field x language x cause)

| # | Field | Lang | Cause | Outcome | Runs broken | Cases |
|---|---|---|---|---|---|---|
| 1 | amount | bn | asr | fn | 21 | bn-06 bn-13 bn-16 bn-20 bn-24 bn-02 bn-05 bn-07 +3 |
| 2 | suspectPhone | bn | asr | fn | 14 | bn-09 bn-22 bn-33 bn-39 |
| 3 | bank | bn | asr | fn | 13 | bn-01 bn-12 bn-16 bn-18 bn-30 bn-06 bn-21 |
| 4 | time | bn | asr | wrong | 12 | bn-07 bn-12 bn-26 bn-28 bn-40 bn-03 bn-20 |
| 5 | scamType | bn | asr | fn | 10 | bn-03 bn-04 bn-16 bn-05 bn-07 bn-18 |
| 6 | time | bn | asr | fn | 9 | bn-01 bn-10 bn-16 bn-27 bn-13 |
| 7 | amount | bn | asr | wrong | 8 | bn-07 bn-20 bn-24 bn-31 bn-04 |
| 8 | suspectUpi | bn | asr | fn | 8 | bn-10 bn-34 |
| 9 | utr | bn | asr | fn | 8 | bn-14 bn-31 |
| 10 | suspectAccount | bn | asr | fn | 3 | bn-19 |
| 11 | time | bn | extractor_form | wrong | 3 | bn-20 bn-28 |
| 12 | bank | bn | extractor_form | fn | 3 | bn-05 bn-12 bn-13 |
| 13 | suspectPhone | bn | extractor_form | fn | 2 | bn-33 |
| 14 | time | bn | extractor_form | fn | 1 | bn-02 |
| 15 | paymentApp | bn | extractor_form | fn | 1 | bn-02 |
| 16 | scamType | bn | extractor_form | fn | 1 | bn-05 |
| 17 | paymentApp | bn | asr | fn | 1 | bn-08 |
| 18 | suspectAccount | bn | asr | wrong | 1 | bn-19 |

## Worst 40 failures

Ranked by the share of a case's ASR runs (all voices, noise, rates) that are not fully correct, at most 6 per language. Transcript shown is one failing run (clean run first where possible).

### 1. bn-16 (story) - fails 100% of 4 runs

- Reference: আমার account থেকে 20,000 টাকা debit হয়ে গেছে, ICICI bank, এক ঘণ্টা আগে customer care এ ফোন করেছিলাম
- Transcript (`bn-16__GiuseppeMultilingual__r0__bn`): আমার এক কাউন থেকে বিসাজার টাকা ডিবেট হয়ে গেছে, ইসিসি ব্যাংক এক ঘন্টা আগে ক্ষস্টমর খেয়ার এ ফোন করেছিলাম।

| Field | Outcome | Expected | Got (ASR) | Got (reference) | Diagnosis |
|---|---|---|---|---|---|
| amount | fn | 20000 | - | 20000 | **asr**: value not in the transcript |
| scamType | fn | fake_customer_care | - | fake_customer_care | **asr**: ASR lost/changed: customer care |

### 2. bn-20 (story) - fails 100% of 4 runs

- Reference: উম্ম... মানে, গতকাল দুপুর আড়াইটায় ফোনপে থেকে দু হাজার ছশো টাকা গেছে
- Transcript (`bn-20__GiuseppeMultilingual__r0__bn`): ওমানে, গতকাল দুপুর আড়াইটা অ্যায়টা ফোন পে থেকে দুহাজার ছোসো টাক্যা গেছে।

| Field | Outcome | Expected | Got (ASR) | Got (reference) | Diagnosis |
|---|---|---|---|---|---|
| amount | fn | 2600 | - | 2600 | **asr**: value not in the transcript |
| time | wrong | -1d 14:30 (1290 min ago) | -1d 14:00 (1320 min ago) | -1d 14:30 (1290 min ago) | **extractor_form**: near-spelling variant of: আড়াইটায় |

### 3. bn-13 (story) - fails 100% of 4 runs

- Reference: আমার ১৫০০০ টাকা চলে গেছে, এক্সিস ব্যাংক, ৩ দিন আগে
- Transcript (`bn-13__RemyMultilingual__r0__bn`): আমার এক পাঁচ ট্রিপেল শূন্য টাকা চলে গেছে অ্যাক্সিস ব্যাংক তিন দিন আগে।

| Field | Outcome | Expected | Got (ASR) | Got (reference) | Diagnosis |
|---|---|---|---|---|---|
| amount | fn | 15000 | - | 15000 | **asr**: value not in the transcript |

### 4. bn-18 (story) - fails 100% of 4 runs

- Reference: দুই লাখ পঞ্চাশ হাজার টাকা ইনভেস্টমেন্টের নামে নিয়ে নিয়েছে, বলেছিল টাকা ডাবল হবে, ইয়েস ব্যাংক
- Transcript (`bn-18__GiuseppeMultilingual__r0__bn`): দুই লাক পঞ্চাশ হাজার টাকা ইনভেস্টমেন্টের নামে নিয়ে নিয়েছে, বলেছিল টাকা ডাবল হবে, ইস ব্যাং।

| Field | Outcome | Expected | Got (ASR) | Got (reference) | Diagnosis |
|---|---|---|---|---|---|
| bank | fn | Yes Bank | - | Yes Bank | **asr**: ASR lost/changed: ইয়েস |

### 5. bn-06 (story) - fails 100% of 4 runs

- Reference: টেলিগ্রামে পার্ট টাইম জবের টাস্ক দিয়েছিল, তারপর ইনভেস্ট করতে বলল, আমি সাতচল্লিশ হাজার টাকা দিয়ে দিয়েছি, কোটাক ব্যাংক থেকে
- Transcript (`bn-06__GiuseppeMultilingual__r0__bn`): টেলিগ্রামে পার টাইম জবে টাস্ক দিয়েছিল, তারপর ইনভেস্ট করতে বলল, আমি স্বাচ্চল্লী সাজার টাকা দিয়ে নিয়েছি কোটাক ব্যাংক থেকে।

| Field | Outcome | Expected | Got (ASR) | Got (reference) | Diagnosis |
|---|---|---|---|---|---|
| amount | fn | 47000 | - | 47000 | **asr**: value not in the transcript |

### 6. bn-10 (story) - fails 100% of 4 runs

- Reference: আমি UPI ID rahul dot kyc at ybl এ আট হাজার টাকা পাঠিয়েছি, কুড়ি মিনিট আগে
- Transcript (`bn-10__GiuseppeMultilingual__r0__bn`): আমি উপি-এডরেহোল-দোট-খিক-অ্যাটিএবল-এ আট হাজার তাকা পাঠিয়েছি, কুড়ি মিনিট আগে।

| Field | Outcome | Expected | Got (ASR) | Got (reference) | Diagnosis |
|---|---|---|---|---|---|
| suspectUpi | fn | rahul.kyc@ybl | - | rahul.kyc@ybl | **asr**: value not in the transcript |
