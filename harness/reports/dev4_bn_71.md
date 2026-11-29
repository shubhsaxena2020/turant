# Turant pipeline eval: dev4_bn_71

Generated 2026-11-29T00:35:42.900Z. Extractor: `..\prototype\src\lib\extract.ts`. 280 cases, 32 ASR transcripts scored.
Speech: edge-tts Indian neural voices (2 per language, 3 for en) -> 16 kHz mono -> optional synthetic noise -> local Whisper large-v3-turbo (int8, OpenVINO) with the language token forced -> `extractFields` / `interpret` / `parseCorrection`. Fixed clock: Sat Nov 21 2026 12:00:00 GMT+0530 (India Standard Time).

## Headline

| Input | Runs | Case fully correct % | Unambiguous-only % | Field P | Field R | Field F1 | WER % | CER % |
|---|---|---|---|---|---|---|---|---|
| Reference text (perfect ASR) | 280 | 100.0 | 100.0 | 100.0 | 100.0 | 100.0 | - | - |
| ASR clean, normal rate | 0 | - | - | - | - | - | - | - |
| ASR noise 15 dB | 0 | - | - | - | - | - | - | - |
| ASR noise 5 dB | 0 | - | - | - | - | - | - | - |
| ASR rate -15% / +15% | 0 | - | - | - | - | - | - | - |
| ASR all (forced language) | 32 | 12.5 | 12.5 | 88.9 | 53.8 | 67.1 | 44.6 | 26.9 |

**Ceiling for extract.ts work alone** (every `extractor` and `extractor_form` error below fixed, ASR unchanged): -% of clean runs and 15.6% of all runs fully correct. Per language (clean): hi -%, en -%, bn -%, ta -%, te -%, mr -%, kn -%. The rest needs ASR changes.

"Case fully correct": every expected field right and nothing spurious. Field P/R/F1 are micro-averaged over all fields (a wrong value counts as both a false positive and a false negative). WER/CER are against the native-script reference after light normalisation; Whisper's choice of digits vs number words and Latin vs native script inflates them, so read WER as relative, not absolute.

## Per field

| Field | Support | Ref P | Ref R | Ref F1 | ASR-clean P | ASR-clean R | ASR-clean F1 | ASR-all F1 |
|---|---|---|---|---|---|---|---|---|
| amount | 166 | 100.0 | 100.0 | 100.0 | - | - | - | 66.7 |
| time | 113 | 100.0 | 100.0 | 100.0 | - | - | - | 66.7 |
| scamType | 81 | 100.0 | 100.0 | 100.0 | - | - | - | 60.9 |
| bank | 97 | 100.0 | 100.0 | 100.0 | - | - | - | 90.3 |
| paymentApp | 29 | 100.0 | 100.0 | 100.0 | - | - | - | 66.7 |
| utr | 21 | 100.0 | 100.0 | 100.0 | - | - | - | - |
| suspectUpi | 16 | 100.0 | 100.0 | 100.0 | - | - | - | - |
| suspectPhone | 29 | 100.0 | 100.0 | 100.0 | - | - | - | - |
| suspectAccount | 7 | 100.0 | 100.0 | 100.0 | - | - | - | - |
| intent | 7 | 100.0 | 100.0 | 100.0 | - | - | - | - |
| **micro** | 566 | 100.0 | 100.0 | 100.0 | - | - | - | 67.1 |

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
| clean | 16 | 12.5 | 69.0 | 42.2 | 25.6 |
| fast null dB | 4 | 25.0 | 76.2 | 50.7 | 31.5 |
| phone8k null dB | 4 | 25.0 | 85.7 | 52.2 | 31.1 |
| pink10 10 dB | 4 | 0.0 | 50.0 | 47.0 | 27.8 |
| slow null dB | 4 | 0.0 | 47.6 | 37.9 | 22.5 |

| SNR (clean = all base clips) | Runs | Fully correct % | Field F1 | WER % |
|---|---|---|---|---|
| clean | 28 | 14.3 | 69.4 | 44.3 |
| 10 dB | 4 | 0.0 | 50.0 | 47.0 |

| Voice (clean, normal rate) | Runs | Fully correct % | Field F1 | WER % | CER % |
|---|---|---|---|---|---|

| Rate (clean) | Runs | Fully correct % | Field F1 | WER % |
|---|---|---|---|---|
| +0% | 16 | 12.5 | 69.0 | 42.2 |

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
| all forced-language runs | 49 | 45 (92%) | 4 (8%) | 0 (0%) | 0 |
| clean | 40 | 36 (90%) | 4 (10%) | 0 (0%) | 0 |
| 10 dB | 9 | 9 (100%) | 0 (0%) | 0 (0%) | 0 |

| Field | Errors | asr | extractor_form | extractor |
|---|---|---|---|---|
| amount | 14 | 14 | 0 | 0 |
| time | 9 | 9 | 0 | 0 |
| scamType | 9 | 6 | 3 | 0 |
| paymentApp | 6 | 6 | 0 | 0 |
| suspectUpi | 4 | 4 | 0 | 0 |
| utr | 4 | 4 | 0 | 0 |
| bank | 3 | 2 | 1 | 0 |

| Lang | Errors | asr | extractor_form | extractor |
|---|---|---|---|---|
| bn | 49 | 45 | 4 | 0 |

## Biggest failure clusters (field x language x cause)

| # | Field | Lang | Cause | Outcome | Runs broken | Cases |
|---|---|---|---|---|---|---|
| 1 | amount | bn | asr | fn | 10 | bn-04 bn-06 bn-08 bn-16 |
| 2 | time | bn | asr | fn | 7 | bn-04 bn-12 bn-16 |
| 3 | paymentApp | bn | asr | fn | 6 | bn-04 bn-08 |
| 4 | scamType | bn | asr | fn | 6 | bn-04 bn-08 bn-16 |
| 5 | amount | bn | asr | wrong | 4 | bn-04 bn-14 |
| 6 | suspectUpi | bn | asr | fn | 4 | bn-10 |
| 7 | utr | bn | asr | fn | 4 | bn-14 |
| 8 | scamType | bn | extractor_form | fn | 3 | bn-08 |
| 9 | time | bn | asr | wrong | 2 | bn-04 bn-12 |
| 10 | bank | bn | asr | fn | 2 | bn-16 |
| 11 | bank | bn | extractor_form | fp | 1 | bn-04 |

## Worst 40 failures

Ranked by the share of a case's ASR runs (all voices, noise, rates) that are not fully correct, at most 6 per language. Transcript shown is one failing run (clean run first where possible).

### 1. bn-04 (story) - fails 100% of 4 runs

- Reference: একজন বলল ভুল করে টাকা পাঠিয়ে দিয়েছে, ফেরত দিতে বলল, আমি গুগল পে দিয়ে বারো হাজার পাঁচশো টাকা পাঠিয়ে দিলাম, দুই ঘণ্টা আগে
- Transcript (`bn-04__WilliamDev4__r0__bn`): একজন বলল ভুল করে টাকা পাঠিয়ে দিয়েছে ফেরোত দিতে বলল, আমি গোগল্পে দিয়ে বারো হাজা পাচ্য টাকা পাঠিয়ে দিলাম দ্রি ঘণটা আগে।

| Field | Outcome | Expected | Got (ASR) | Got (reference) | Diagnosis |
|---|---|---|---|---|---|
| amount | fn | 12500 | - | 12500 | **asr**: value not in the transcript |
| time | wrong | today 10:00 (120 min ago) | today 11:00 (60 min ago) | today 10:00 (120 min ago) | **asr**: ASR lost/changed: দুই |
| bank | fp | - | Canara Bank | - | **extractor_form**: spurious value from a near-correct transcript |
| paymentApp | fn | Google Pay | - | Google Pay | **asr**: ASR lost/changed: গুগল |

### 2. bn-16 (story) - fails 100% of 4 runs

- Reference: আমার account থেকে 20,000 টাকা debit হয়ে গেছে, ICICI bank, এক ঘণ্টা আগে customer care এ ফোন করেছিলাম
- Transcript (`bn-16__WilliamDev4__r0__bn`): আমার এক কাউন থেকে বিসাজার টাকা ডিবেট হয়ে গেছে, ইসাসি ব্যাংক এক ঘন্টা আগে ক্ষস্টমার খেয়ার এ ফোন করেছিলাম।

| Field | Outcome | Expected | Got (ASR) | Got (reference) | Diagnosis |
|---|---|---|---|---|---|
| amount | fn | 20000 | - | 20000 | **asr**: value not in the transcript |
| scamType | fn | fake_customer_care | - | fake_customer_care | **asr**: ASR lost/changed: customer care |
| bank | fn | ICICI Bank | - | ICICI Bank | **asr**: ASR lost/changed: ICICI |

### 3. bn-08 (story) - fails 100% of 4 runs

- Reference: একটা ভিডিও কল এসেছিল, রেকর্ড করে এখন ব্ল্যাকমেইল করছে, পেটিএম দিয়ে পনেরো হাজার টাকা দিয়ে দিয়েছি
- Transcript (`bn-08__WilliamDev4__r0__bn`): একটা ভিডিও কলেশে ছিলো রেকর্ড করে এখন ব্ল্যাকমিল করছে পেটিয়াম দিয়ে পনেরও হাজার টাকা দিয়ে দিয়েছি।

| Field | Outcome | Expected | Got (ASR) | Got (reference) | Diagnosis |
|---|---|---|---|---|---|
| amount | fn | 15000 | - | 15000 | **asr**: value not in the transcript |
| scamType | fn | sextortion | - | sextortion | **extractor_form**: near-spelling variant of: ব্ল্যাকমেইল |
| paymentApp | fn | Paytm | - | Paytm | **asr**: ASR lost/changed: পেটিএম |

### 4. bn-14 (story) - fails 100% of 4 runs

- Reference: ইউপিআই রেফারেন্স নম্বর 4 0 3 2 1 8 7 6 5 4 3 2, পাঁচ হাজার টাকা কেটেছে
- Transcript (`bn-14__EmmaDev4__r0__bn`): ইউপিয় রেফারেন্স নম্বর চার শূন্য তিন দুই এক আট সাতসয় পাচ, চার তিন দুই পাচ হাজার টাকা খেটেছে।

| Field | Outcome | Expected | Got (ASR) | Got (reference) | Diagnosis |
|---|---|---|---|---|---|
| utr | fn | 403218765432 | - | 403218765432 | **asr**: value not in the transcript |

### 5. bn-06 (story) - fails 100% of 4 runs

- Reference: টেলিগ্রামে পার্ট টাইম জবের টাস্ক দিয়েছিল, তারপর ইনভেস্ট করতে বলল, আমি সাতচল্লিশ হাজার টাকা দিয়ে দিয়েছি, কোটাক ব্যাংক থেকে
- Transcript (`bn-06__EmmaDev4__r0__bn`): টেলিগ্রামে পার্টাইম জবে টাস্ক দিয়েছিল, তারপর ইন্ভেস্ট করতে বলল, "আমি স্বাচ্ছলী সাজা টাকা দিয়ে দিয়েছি কোটাক ব্যাংক থেকে।"

| Field | Outcome | Expected | Got (ASR) | Got (reference) | Diagnosis |
|---|---|---|---|---|---|
| amount | fn | 47000 | - | 47000 | **asr**: value not in the transcript |

### 6. bn-10 (story) - fails 100% of 4 runs

- Reference: আমি UPI ID rahul dot kyc at ybl এ আট হাজার টাকা পাঠিয়েছি, কুড়ি মিনিট আগে
- Transcript (`bn-10__EmmaDev4__r0__bn`): আমি উপি-এড-রাহল-দট-ক্যেক-অ্যাটিয়বল-এ আট হাজার তাকা পাঠিয়েছি কুডি মিনিট আগে।

| Field | Outcome | Expected | Got (ASR) | Got (reference) | Diagnosis |
|---|---|---|---|---|---|
| suspectUpi | fn | rahul.kyc@ybl | - | rahul.kyc@ybl | **asr**: value not in the transcript |
