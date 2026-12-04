# Turant pipeline eval: dev5_bn_94

Generated 2026-11-30T15:10:49.130Z. Extractor: `..\prototype\src\lib\extract.ts`. 42 cases, 24 ASR transcripts scored.
Speech: edge-tts Indian neural voices (2 per language, 3 for en) -> 16 kHz mono -> optional synthetic noise -> local Whisper large-v3-turbo (int8, OpenVINO) with the language token forced -> `extractFields` / `interpret` / `parseCorrection`. Fixed clock: Sat Nov 21 2026 12:00:00 GMT+0530 (India Standard Time).

## Headline

| Input | Runs | Case fully correct % | Unambiguous-only % | Field P | Field R | Field F1 | WER % | CER % |
|---|---|---|---|---|---|---|---|---|
| Reference text (perfect ASR) | 42 | 100.0 | 100.0 | 100.0 | 100.0 | 100.0 | - | - |
| ASR clean, normal rate | 0 | - | - | - | - | - | - | - |
| ASR noise 15 dB | 0 | - | - | - | - | - | - | - |
| ASR noise 5 dB | 0 | - | - | - | - | - | - | - |
| ASR rate -15% / +15% | 0 | - | - | - | - | - | - | - |
| ASR all (forced language) | 24 | 41.7 | 41.7 | 98.2 | 73.7 | 84.2 | 34.7 | 13.5 |

**Ceiling for extract.ts work alone** (every `extractor` and `extractor_form` error below fixed, ASR unchanged): -% of clean runs and 50.0% of all runs fully correct. Per language (clean): hi -%, en -%, bn -%, ta -%, te -%, mr -%, kn -%. The rest needs ASR changes.

"Case fully correct": every expected field right and nothing spurious. Field P/R/F1 are micro-averaged over all fields (a wrong value counts as both a false positive and a false negative). WER/CER are against the native-script reference after light normalisation; Whisper's choice of digits vs number words and Latin vs native script inflates them, so read WER as relative, not absolute.

## Per field

| Field | Support | Ref P | Ref R | Ref F1 | ASR-clean P | ASR-clean R | ASR-clean F1 | ASR-all F1 |
|---|---|---|---|---|---|---|---|---|
| amount | 39 | 100.0 | 100.0 | 100.0 | - | - | - | 85.7 |
| time | 22 | 100.0 | 100.0 | 100.0 | - | - | - | 76.2 |
| scamType | 34 | 100.0 | 100.0 | 100.0 | - | - | - | 91.9 |
| bank | 21 | 100.0 | 100.0 | 100.0 | - | - | - | 90.9 |
| paymentApp | 17 | 100.0 | 100.0 | 100.0 | - | - | - | 76.9 |
| utr | 0 | - | - | - | - | - | - | - |
| suspectUpi | 1 | 100.0 | 100.0 | 100.0 | - | - | - | - |
| suspectPhone | 3 | 100.0 | 100.0 | 100.0 | - | - | - | 40.0 |
| suspectAccount | 0 | - | - | - | - | - | - | - |
| intent | 0 | - | - | - | - | - | - | - |
| **micro** | 137 | 100.0 | 100.0 | 100.0 | - | - | - | 84.2 |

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
| clean | 12 | 58.3 | 85.3 | 30.0 | 12.7 |
| fast null dB | 3 | 33.3 | 85.7 | 35.3 | 12.1 |
| phone8k null dB | 3 | 66.7 | 84.2 | 52.3 | 19.7 |
| pink10 10 dB | 3 | 0.0 | 76.9 | 47.1 | 17.4 |
| slow null dB | 3 | 0.0 | 84.2 | 22.7 | 8.2 |

| SNR (clean = all base clips) | Runs | Fully correct % | Field F1 | WER % |
|---|---|---|---|---|
| clean | 21 | 47.6 | 85.0 | 32.8 |
| 10 dB | 3 | 0.0 | 76.9 | 47.1 |

| Voice (clean, normal rate) | Runs | Fully correct % | Field F1 | WER % | CER % |
|---|---|---|---|---|---|

| Rate (clean) | Runs | Fully correct % | Field F1 | WER % |
|---|---|---|---|---|
| +0% | 12 | 58.3 | 85.3 | 30.0 |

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
| all forced-language runs | 20 | 18 (90%) | 2 (10%) | 0 (0%) | 0 |
| clean | 17 | 15 (88%) | 2 (12%) | 0 (0%) | 0 |
| 10 dB | 3 | 3 (100%) | 0 (0%) | 0 (0%) | 0 |

| Field | Errors | asr | extractor_form | extractor |
|---|---|---|---|---|
| amount | 5 | 5 | 0 | 0 |
| time | 4 | 4 | 0 | 0 |
| paymentApp | 3 | 1 | 2 | 0 |
| scamType | 3 | 3 | 0 | 0 |
| suspectPhone | 3 | 3 | 0 | 0 |
| bank | 2 | 2 | 0 | 0 |

| Lang | Errors | asr | extractor_form | extractor |
|---|---|---|---|---|
| bn | 20 | 18 | 2 | 0 |

## Biggest failure clusters (field x language x cause)

| # | Field | Lang | Cause | Outcome | Runs broken | Cases |
|---|---|---|---|---|---|---|
| 1 | amount | bn | asr | fn | 5 | d5bn-02 d5bn-05 d5bn-06 |
| 2 | time | bn | asr | fn | 3 | d5bn-03 |
| 3 | scamType | bn | asr | fn | 3 | d5bn-03 d5bn-06 |
| 4 | suspectPhone | bn | asr | fn | 3 | d5bn-04 |
| 5 | paymentApp | bn | extractor_form | fn | 2 | d5bn-01 |
| 6 | bank | bn | asr | fn | 2 | d5bn-03 |
| 7 | time | bn | asr | wrong | 1 | d5bn-05 |
| 8 | paymentApp | bn | asr | fn | 1 | d5bn-06 |

## Worst 40 failures

Ranked by the share of a case's ASR runs (all voices, noise, rates) that are not fully correct, at most 6 per language. Transcript shown is one failing run (clean run first where possible).

### 1. d5bn-03 (story) - fails 75% of 4 runs

- Reference: কাল সন্ধ্যা সাতটায় ব্যাংকের লোক বলে ফোন করল, আমি ওটিপি বলে দিলাম, এইচডিএফসি থেকে বারো হাজার টাকা ডেবিট হয়েছে
- Transcript (`d5bn-03__TanishaaDev5__r0__slow__bn`): কালসন্ধা স্বাকটায় ব্যাংকের লোক বলে ফোন করল, আমি ওটিপি বলে দিলাম এইচডিএফসি থেকে বারো হাজার টাকার দেবিট হয়েছে।

| Field | Outcome | Expected | Got (ASR) | Got (reference) | Diagnosis |
|---|---|---|---|---|---|
| time | fn | -1d 19:00 (1020 min ago) | - | -1d 19:00 (1020 min ago) | **asr**: ASR lost/changed: সন্ধ্যা |

### 2. d5bn-04 (story) - fails 75% of 4 runs

- Reference: কেওয়াইসি আপডেটের নামে যে নম্বর থেকে ফোন এসেছিল সেটা নয় এক দুই তিন চার পাঁচ ছয় সাত আট শূন্য
- Transcript (`d5bn-04__TanishaaDev5__r0__pink10__bn`): কইসি অপ্টেটের নামে যে নম্যন থেকে ফোন এসে ছিল "সেটা নয়" এক দুই তিনি পান সৈয় সাপ আটসুনো।

| Field | Outcome | Expected | Got (ASR) | Got (reference) | Diagnosis |
|---|---|---|---|---|---|
| suspectPhone | fn | 9123456780 | - | 9123456780 | **asr**: value not in the transcript |

### 3. d5bn-05 (story) - fails 50% of 4 runs

- Reference: আজ সকাল এগারোটায় কিউআর কোড স্ক্যান করে অ্যাক্সিস ব্যাংক থেকে পঁচাত্তর হাজার টাকা চলে গেছে
- Transcript (`d5bn-05__BashkarDev5__r0__bn`): আজ সকাল-এগারোটাইকীওয়ার কোড স্ক্যান করে অ্যাক্সিস ব্যাংক থেকে প্রচাত্যর হাজার তাকা চলে গেছে।

| Field | Outcome | Expected | Got (ASR) | Got (reference) | Diagnosis |
|---|---|---|---|---|---|
| amount | fn | 75000 | - | 75000 | **asr**: value not in the transcript |
| time | wrong | today 11:00 (60 min ago) | today 09:00 (180 min ago) | today 11:00 (60 min ago) | **asr**: ASR lost/changed: এগারোটায় |

### 4. d5bn-06 (story) - fails 50% of 4 runs

- Reference: ভুল করে টাকা পাঠিয়েছে বলে গুগল পে দিয়ে আমার থেকে তিন হাজার দুশো টাকা ফেরত নিল
- Transcript (`d5bn-06__BashkarDev5__r0__bn`): ভুন করে টাকা পাঠিয়েছে বলে গুগল্প এ দিয়ে আমার থেকে তিন হাজার দূশ টাকা ফেরত নিল।

| Field | Outcome | Expected | Got (ASR) | Got (reference) | Diagnosis |
|---|---|---|---|---|---|
| scamType | fn | wrong_transfer | - | wrong_transfer | **asr**: ASR lost/changed: ভুল |
| paymentApp | fn | Google Pay | - | Google Pay | **asr**: ASR lost/changed: পে |

### 5. d5bn-01 (story) - fails 50% of 4 runs

- Reference: দশ মিনিট আগে ফোনপে থেকে চারশো পঞ্চাশ টাকা কেটে গেছে
- Transcript (`d5bn-01__BashkarDev5__r0__bn`): দশ মিনিট আগে ফোনতে থেকে চারস্ব-পঞ্চাস টাকা কেটে গেছে।

| Field | Outcome | Expected | Got (ASR) | Got (reference) | Diagnosis |
|---|---|---|---|---|---|
| paymentApp | fn | PhonePe | - | PhonePe | **extractor_form**: near-spelling variant of: ফোনপে |

### 6. d5bn-02 (story) - fails 50% of 4 runs

- Reference: টেলিগ্রামে টাস্ক দিয়ে ইনভেস্ট করতে বলল, আমি এসবিআই অ্যাকাউন্ট থেকে দুই লাখ চল্লিশ হাজার টাকা দিয়েছি
- Transcript (`d5bn-02__TanishaaDev5__r0__fast__bn`): টেলিগ্রামে টাস্ক দিয়ে ইনভেস্ট করতে বলল, আমি এসবিআই অ্যাকাউন্ট থেকে দুই লাগচলী সাজা টাকা দিয়েছি।

| Field | Outcome | Expected | Got (ASR) | Got (reference) | Diagnosis |
|---|---|---|---|---|---|
| amount | fn | 240000 | - | 240000 | **asr**: value not in the transcript |
