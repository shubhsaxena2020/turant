# Turant pipeline eval: dev4A_bn_prep_p1

Generated 2026-11-29T01:46:26.986Z. Extractor: `..\prototype\src\lib\extract.ts`. 280 cases, 16 ASR transcripts scored.
Speech: edge-tts Indian neural voices (2 per language, 3 for en) -> 16 kHz mono -> optional synthetic noise -> local Whisper large-v3-turbo (int8, OpenVINO) with the language token forced -> `extractFields` / `interpret` / `parseCorrection`. Fixed clock: Sat Nov 21 2026 12:00:00 GMT+0530 (India Standard Time).

## Headline

| Input | Runs | Case fully correct % | Unambiguous-only % | Field P | Field R | Field F1 | WER % | CER % |
|---|---|---|---|---|---|---|---|---|
| Reference text (perfect ASR) | 280 | 100.0 | 100.0 | 100.0 | 100.0 | 100.0 | - | - |
| ASR clean, normal rate | 0 | - | - | - | - | - | - | - |
| ASR noise 15 dB | 0 | - | - | - | - | - | - | - |
| ASR noise 5 dB | 0 | - | - | - | - | - | - | - |
| ASR rate -15% / +15% | 0 | - | - | - | - | - | - | - |
| ASR all (forced language) | 16 | 18.8 | 18.8 | 93.8 | 57.7 | 71.4 | 43.7 | 25.7 |

**Ceiling for extract.ts work alone** (every `extractor` and `extractor_form` error below fixed, ASR unchanged): -% of clean runs and 18.8% of all runs fully correct. Per language (clean): hi -%, en -%, bn -%, ta -%, te -%, mr -%, kn -%. The rest needs ASR changes.

"Case fully correct": every expected field right and nothing spurious. Field P/R/F1 are micro-averaged over all fields (a wrong value counts as both a false positive and a false negative). WER/CER are against the native-script reference after light normalisation; Whisper's choice of digits vs number words and Latin vs native script inflates them, so read WER as relative, not absolute.

## Per field

| Field | Support | Ref P | Ref R | Ref F1 | ASR-clean P | ASR-clean R | ASR-clean F1 | ASR-all F1 |
|---|---|---|---|---|---|---|---|---|
| amount | 166 | 100.0 | 100.0 | 100.0 | - | - | - | 69.2 |
| time | 113 | 100.0 | 100.0 | 100.0 | - | - | - | 84.2 |
| scamType | 81 | 100.0 | 100.0 | 100.0 | - | - | - | 76.9 |
| bank | 97 | 100.0 | 100.0 | 100.0 | - | - | - | 85.7 |
| paymentApp | 29 | 100.0 | 100.0 | 100.0 | - | - | - | 50.0 |
| utr | 21 | 100.0 | 100.0 | 100.0 | - | - | - | - |
| suspectUpi | 16 | 100.0 | 100.0 | 100.0 | - | - | - | - |
| suspectPhone | 29 | 100.0 | 100.0 | 100.0 | - | - | - | - |
| suspectAccount | 7 | 100.0 | 100.0 | 100.0 | - | - | - | - |
| intent | 7 | 100.0 | 100.0 | 100.0 | - | - | - | - |
| **micro** | 566 | 100.0 | 100.0 | 100.0 | - | - | - | 71.4 |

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
| clean | 8 | 12.5 | 69.8 | 40.7 | 25.0 |
| fast null dB | 2 | 50.0 | 72.7 | 43.8 | 13.5 |
| phone8k null dB | 2 | 50.0 | 92.3 | 41.9 | 20.5 |
| pink10 10 dB | 2 | 0.0 | 44.4 | 44.1 | 34.2 |
| slow null dB | 2 | 0.0 | 75.0 | 55.3 | 35.1 |

| SNR (clean = all base clips) | Runs | Fully correct % | Field F1 | WER % |
|---|---|---|---|---|
| clean | 14 | 21.4 | 74.7 | 43.6 |
| 10 dB | 2 | 0.0 | 44.4 | 44.1 |

| Voice (clean, normal rate) | Runs | Fully correct % | Field F1 | WER % | CER % |
|---|---|---|---|---|---|

| Rate (clean) | Runs | Fully correct % | Field F1 | WER % |
|---|---|---|---|---|
| +0% | 8 | 12.5 | 69.8 | 40.7 |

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
| all forced-language runs | 22 | 21 (95%) | 1 (5%) | 0 (0%) | 0 |
| clean | 17 | 17 (100%) | 0 (0%) | 0 (0%) | 0 |
| 10 dB | 5 | 4 (80%) | 1 (20%) | 0 (0%) | 0 |

| Field | Errors | asr | extractor_form | extractor |
|---|---|---|---|---|
| amount | 7 | 7 | 0 | 0 |
| paymentApp | 4 | 4 | 0 | 0 |
| scamType | 3 | 2 | 1 | 0 |
| time | 2 | 2 | 0 | 0 |
| suspectUpi | 2 | 2 | 0 | 0 |
| utr | 2 | 2 | 0 | 0 |
| bank | 2 | 2 | 0 | 0 |

| Lang | Errors | asr | extractor_form | extractor |
|---|---|---|---|---|
| bn | 22 | 21 | 1 | 0 |

## Biggest failure clusters (field x language x cause)

| # | Field | Lang | Cause | Outcome | Runs broken | Cases |
|---|---|---|---|---|---|---|
| 1 | amount | bn | asr | fn | 6 | bn-04 bn-06 bn-08 bn-16 |
| 2 | paymentApp | bn | asr | fn | 4 | bn-04 bn-08 |
| 3 | suspectUpi | bn | asr | fn | 2 | bn-10 |
| 4 | utr | bn | asr | fn | 2 | bn-14 |
| 5 | scamType | bn | asr | fn | 2 | bn-16 |
| 6 | bank | bn | asr | fn | 2 | bn-16 |
| 7 | amount | bn | asr | wrong | 1 | bn-04 |
| 8 | time | bn | asr | fn | 1 | bn-04 |
| 9 | scamType | bn | extractor_form | fn | 1 | bn-08 |
| 10 | time | bn | asr | wrong | 1 | bn-12 |

## Worst 40 failures

Ranked by the share of a case's ASR runs (all voices, noise, rates) that are not fully correct, at most 6 per language. Transcript shown is one failing run (clean run first where possible).

### 1. bn-16 (story) - fails 100% of 2 runs

- Reference: আমার account থেকে 20,000 টাকা debit হয়ে গেছে, ICICI bank, এক ঘণ্টা আগে customer care এ ফোন করেছিলাম
- Transcript (`bn-16__WilliamDev4__r0__bn`): আমার এক খান থেকে বিসাজার টাকা ডিবেট হয়ে গেছে, ইসাসি ব্যাংক এক ঘন্টা আগে ক্ষস্টমার ক্ষেড় এ ফোন করেছিল�ান।

| Field | Outcome | Expected | Got (ASR) | Got (reference) | Diagnosis |
|---|---|---|---|---|---|
| amount | fn | 20000 | - | 20000 | **asr**: value not in the transcript |
| scamType | fn | fake_customer_care | - | fake_customer_care | **asr**: ASR lost/changed: customer care |
| bank | fn | ICICI Bank | - | ICICI Bank | **asr**: ASR lost/changed: ICICI |

### 2. bn-04 (story) - fails 100% of 2 runs

- Reference: একজন বলল ভুল করে টাকা পাঠিয়ে দিয়েছে, ফেরত দিতে বলল, আমি গুগল পে দিয়ে বারো হাজার পাঁচশো টাকা পাঠিয়ে দিলাম, দুই ঘণ্টা আগে
- Transcript (`bn-04__WilliamDev4__r0__bn`): একজন বলল ভুল করে টাকা পাঠিয়ে দিয়েছে ফেরোত দিতে বলল, আমি গোগল্পে দিয়ে বারো হাজার পাচ্য টাকা পাঠিয়ে দিলাম দুই ঘণ্টা আগে।

| Field | Outcome | Expected | Got (ASR) | Got (reference) | Diagnosis |
|---|---|---|---|---|---|
| amount | wrong | 12500 | 1000 | 12500 | **asr**: value not in the transcript |
| paymentApp | fn | Google Pay | - | Google Pay | **asr**: ASR lost/changed: গুগল |

### 3. bn-08 (story) - fails 100% of 2 runs

- Reference: একটা ভিডিও কল এসেছিল, রেকর্ড করে এখন ব্ল্যাকমেইল করছে, পেটিএম দিয়ে পনেরো হাজার টাকা দিয়ে দিয়েছি
- Transcript (`bn-08__WilliamDev4__r0__bn`): একটা ভিডিও কলেশে ছিলো রেকর্ড করে এখন ব্ল্যাকমেইল করছে পেটিয়াম দিয়ে পনেরও হাজার টাকা দিয়ে দিয়েছি।

| Field | Outcome | Expected | Got (ASR) | Got (reference) | Diagnosis |
|---|---|---|---|---|---|
| amount | fn | 15000 | - | 15000 | **asr**: value not in the transcript |
| paymentApp | fn | Paytm | - | Paytm | **asr**: ASR lost/changed: পেটিএম |

### 4. bn-06 (story) - fails 100% of 2 runs

- Reference: টেলিগ্রামে পার্ট টাইম জবের টাস্ক দিয়েছিল, তারপর ইনভেস্ট করতে বলল, আমি সাতচল্লিশ হাজার টাকা দিয়ে দিয়েছি, কোটাক ব্যাংক থেকে
- Transcript (`bn-06__EmmaDev4__r0__bn`): টেলিগ্রামে পার্টটাইম জবে টাস্ক দিয়েছিল, তারপর ইন্ভেস্ট করতে বলল, "আমি স্বাচ্ছলী সাজা টাকা দিয়ে দিয়েছি কোটাক ব্যাংক থেকে।"

| Field | Outcome | Expected | Got (ASR) | Got (reference) | Diagnosis |
|---|---|---|---|---|---|
| amount | fn | 47000 | - | 47000 | **asr**: value not in the transcript |

### 5. bn-10 (story) - fails 100% of 2 runs

- Reference: আমি UPI ID rahul dot kyc at ybl এ আট হাজার টাকা পাঠিয়েছি, কুড়ি মিনিট আগে
- Transcript (`bn-10__EmmaDev4__r0__bn`): আমি উপি-এড-রাহো-ডো-ক্যাট-অ্যাট-এবল এ আট হাজার তাকা পাঠিয়েছি কুডি মিনিট আগে।

| Field | Outcome | Expected | Got (ASR) | Got (reference) | Diagnosis |
|---|---|---|---|---|---|
| suspectUpi | fn | rahul.kyc@ybl | - | rahul.kyc@ybl | **asr**: value not in the transcript |

### 6. bn-14 (story) - fails 100% of 2 runs

- Reference: ইউপিআই রেফারেন্স নম্বর 4 0 3 2 1 8 7 6 5 4 3 2, পাঁচ হাজার টাকা কেটেছে
- Transcript (`bn-14__EmmaDev4__r0__bn`): ইউপিয় রেফারেন্স নম্বর চার শূন্য তিন দুই এক আট স্বাচ্ছয় পাঁচ চার তিন দুই পাঁচ হাজার টাকা খেটেছে।

| Field | Outcome | Expected | Got (ASR) | Got (reference) | Diagnosis |
|---|---|---|---|---|---|
| utr | fn | 403218765432 | - | 403218765432 | **asr**: value not in the transcript |
