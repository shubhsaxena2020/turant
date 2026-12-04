# Turant pipeline eval: dev6_bn_94

Generated 2026-11-30T15:14:14.040Z. Extractor: `..\prototype\src\lib\extract.ts`. 42 cases, 24 ASR transcripts scored.
Speech: edge-tts Indian neural voices (2 per language, 3 for en) -> 16 kHz mono -> optional synthetic noise -> local Whisper large-v3-turbo (int8, OpenVINO) with the language token forced -> `extractFields` / `interpret` / `parseCorrection`. Fixed clock: Sat Nov 21 2026 12:00:00 GMT+0530 (India Standard Time).

## Headline

| Input | Runs | Case fully correct % | Unambiguous-only % | Field P | Field R | Field F1 | WER % | CER % |
|---|---|---|---|---|---|---|---|---|
| Reference text (perfect ASR) | 42 | 100.0 | 100.0 | 100.0 | 100.0 | 100.0 | - | - |
| ASR clean, normal rate | 0 | - | - | - | - | - | - | - |
| ASR noise 15 dB | 0 | - | - | - | - | - | - | - |
| ASR noise 5 dB | 0 | - | - | - | - | - | - | - |
| ASR rate -15% / +15% | 0 | - | - | - | - | - | - | - |
| ASR all (forced language) | 24 | 37.5 | 37.5 | 86.4 | 71.3 | 78.1 | 35.2 | 13.3 |

**Ceiling for extract.ts work alone** (every `extractor` and `extractor_form` error below fixed, ASR unchanged): -% of clean runs and 37.5% of all runs fully correct. Per language (clean): hi -%, en -%, bn -%, ta -%, te -%, mr -%, kn -%. The rest needs ASR changes.

"Case fully correct": every expected field right and nothing spurious. Field P/R/F1 are micro-averaged over all fields (a wrong value counts as both a false positive and a false negative). WER/CER are against the native-script reference after light normalisation; Whisper's choice of digits vs number words and Latin vs native script inflates them, so read WER as relative, not absolute.

## Per field

| Field | Support | Ref P | Ref R | Ref F1 | ASR-clean P | ASR-clean R | ASR-clean F1 | ASR-all F1 |
|---|---|---|---|---|---|---|---|---|
| amount | 42 | 100.0 | 100.0 | 100.0 | - | - | - | 63.4 |
| time | 28 | 100.0 | 100.0 | 100.0 | - | - | - | 68.8 |
| scamType | 35 | 100.0 | 100.0 | 100.0 | - | - | - | 91.9 |
| bank | 14 | 100.0 | 100.0 | 100.0 | - | - | - | 100.0 |
| paymentApp | 14 | 100.0 | 100.0 | 100.0 | - | - | - | 93.3 |
| utr | 7 | 100.0 | 100.0 | 100.0 | - | - | - | 40.0 |
| suspectUpi | 0 | - | - | - | - | - | - | - |
| suspectPhone | 0 | - | - | - | - | - | - | - |
| suspectAccount | 0 | - | - | - | - | - | - | - |
| intent | 0 | - | - | - | - | - | - | - |
| **micro** | 140 | 100.0 | 100.0 | 100.0 | - | - | - | 78.1 |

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
| clean | 12 | 41.7 | 83.8 | 33.3 | 12.1 |
| fast null dB | 3 | 100.0 | 100.0 | 30.6 | 10.2 |
| phone8k null dB | 3 | 0.0 | 35.3 | 34.6 | 15.8 |
| pink10 10 dB | 3 | 0.0 | 77.8 | 41.7 | 16.2 |
| slow null dB | 3 | 33.3 | 66.7 | 41.0 | 15.6 |

| SNR (clean = all base clips) | Runs | Fully correct % | Field F1 | WER % |
|---|---|---|---|---|
| clean | 21 | 42.9 | 78.1 | 34.3 |
| 10 dB | 3 | 0.0 | 77.8 | 41.7 |

| Voice (clean, normal rate) | Runs | Fully correct % | Field F1 | WER % | CER % |
|---|---|---|---|---|---|

| Rate (clean) | Runs | Fully correct % | Field F1 | WER % |
|---|---|---|---|---|
| +0% | 12 | 41.7 | 83.8 | 33.3 |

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
| all forced-language runs | 23 | 23 (100%) | 0 (0%) | 0 (0%) | 0 |
| clean | 19 | 19 (100%) | 0 (0%) | 0 (0%) | 0 |
| 10 dB | 4 | 4 (100%) | 0 (0%) | 0 (0%) | 0 |

| Field | Errors | asr | extractor_form | extractor |
|---|---|---|---|---|
| amount | 11 | 11 | 0 | 0 |
| time | 5 | 5 | 0 | 0 |
| scamType | 3 | 3 | 0 | 0 |
| utr | 3 | 3 | 0 | 0 |
| paymentApp | 1 | 1 | 0 | 0 |

| Lang | Errors | asr | extractor_form | extractor |
|---|---|---|---|---|
| bn | 23 | 23 | 0 | 0 |

## Biggest failure clusters (field x language x cause)

| # | Field | Lang | Cause | Outcome | Runs broken | Cases |
|---|---|---|---|---|---|---|
| 1 | amount | bn | asr | fn | 7 | d6bn-01 d6bn-02 d6bn-03 d6bn-06 |
| 2 | time | bn | asr | wrong | 5 | d6bn-01 d6bn-03 |
| 3 | amount | bn | asr | wrong | 4 | d6bn-01 d6bn-03 d6bn-05 |
| 4 | scamType | bn | asr | fn | 3 | d6bn-01 d6bn-03 d6bn-04 |
| 5 | utr | bn | asr | fn | 3 | d6bn-05 |
| 6 | paymentApp | bn | asr | fn | 1 | d6bn-04 |

## Worst 40 failures

Ranked by the share of a case's ASR runs (all voices, noise, rates) that are not fully correct, at most 6 per language. Transcript shown is one failing run (clean run first where possible).

### 1. d6bn-01 (story) - fails 100% of 4 runs

- Reference: আমি পুরনো সোফা অনলাইনে বিক্রি করছিলাম, ক্রেতা টাকা পাঠানোর জন্য কিউআর কোড পাঠাল, স্ক্যান করতেই পরশু দুপুরে আমার অ্যাকাউন্ট থেকে আট হাজার সাতশো পঞ্চাশ টাকা চলে গেল
- Transcript (`d6bn-01__VivienneDev6__r0__bn`): আমি পুরনো শোফা অনলাইনে বিক্রি করছিলাম, ক্রেতা টাকা পাঠানোর জন্য কিওয়ার কোট পাঠাল, স্ক্যান করতেই পর্শু দুপুরে আমার অ্যাকাউন থেকে আট হাজার সাচ্য পঞ্চ টাকা চলে গেল।

| Field | Outcome | Expected | Got (ASR) | Got (reference) | Diagnosis |
|---|---|---|---|---|---|
| amount | fn | 8750 | - | 8750 | **asr**: value not in the transcript |

### 2. d6bn-03 (story) - fails 75% of 4 runs

- Reference: খাবারের অর্ডারের রিফান্ড আসেনি, গুগলে কাস্টমার কেয়ার নম্বর খুঁজে ফোন করলাম, ওরা একটা অ্যাপ ইনস্টল করাল আর আধ ঘণ্টা আগে পেটিএম থেকে চোদ্দ হাজার নশো নিরানব্বই টাকা কেটে গেল
- Transcript (`d6bn-03__VivienneDev6__r0__bn`): খাবারের অর্ডারের রিফান ডাসেনি, গুবলে কাস্টমার ক্যান্ডম্বর খুজে ফোজে ফোন করলাম ওরা একটা অ্যাপ ইন্সটল করাল আর আদ ঘণটা আগে পেটিয়াম থেকে চৌদ্য হাজার নৌস্ব নিরানবই তাকা কেটে গেল।

| Field | Outcome | Expected | Got (ASR) | Got (reference) | Diagnosis |
|---|---|---|---|---|---|
| scamType | fn | fake_customer_care | - | fake_customer_care | **asr**: ASR lost/changed: কেয়ার |

### 3. d6bn-05 (story) - fails 75% of 4 runs

- Reference: ট্রানজ্যাকশন আইডি তিন এক চার এক পাঁচ নয় দুই ছয় পাঁচ তিন পাঁচ আট, আর টাকার পরিমাণ ছিল দুই হাজার তিনশো টাকা
- Transcript (`d6bn-05__VivienneDev6__r0__bn`): ট্রানজেকশন আইডি তিন এক চার এক পাচ নয়, দুই চ্যয়ে পাচ তিন পাচ আত আ টাকার পরিমান ছিল দুই হাজার তিনস টাকা।

| Field | Outcome | Expected | Got (ASR) | Got (reference) | Diagnosis |
|---|---|---|---|---|---|
| utr | fn | 314159265358 | - | 314159265358 | **asr**: value not in the transcript |

### 4. d6bn-02 (story) - fails 50% of 4 runs

- Reference: হোয়াটসঅ্যাপে ভিডিও লাইক করার পার্ট টাইম জব দিল, তারপর টাকা জমা করাল, আমার ব্যাংক অফ বরোদা অ্যাকাউন্ট থেকে বাষট্টি হাজার টাকা চলে গেল
- Transcript (`d6bn-02__RemyDev6__r0__bn`): হোয়াটসায়াপে ভিডিও লাইক করার পার্টটাইম জব দিল, তারপর টাকা জমা করাল, আমার ব্যাংক অফ বরোদা একাউন থেকে বাস্টি হাজার টাকা চলে গেল।

| Field | Outcome | Expected | Got (ASR) | Got (reference) | Diagnosis |
|---|---|---|---|---|---|
| amount | fn | 62000 | - | 62000 | **asr**: value not in the transcript |

### 5. d6bn-06 (story) - fails 50% of 4 runs

- Reference: একজন বলল আমার ক্রেডিট কার্ডের পয়েন্ট শেষ হয়ে যাবে, আমি ওকে ওটিপি বলে দিলাম, তিন দিন আগে আমার কোটাক কার্ড থেকে এক লাখ পনেরো হাজার টাকা চলে গেছে
- Transcript (`d6bn-06__RemyDev6__r0__bn`): একজন বলো আমার ক্রেডিট কার্ডের পয়েন সে সৈয়োজাবে আমিয়োকে অটিপি বলে দিলাম, তিন দিন আগে আমার কোটাক কার থেকে এক লাগ পনেরহ হাজার টাকা চলে গেছে।

| Field | Outcome | Expected | Got (ASR) | Got (reference) | Diagnosis |
|---|---|---|---|---|---|
| amount | fn | 115000 | - | 115000 | **asr**: value not in the transcript |

### 6. d6bn-04 (story) - fails 25% of 4 runs

- Reference: এক মহিলা ফোন করে বলল ভুল করে আমার ফোনপেতে পাঁচ হাজার টাকা পাঠিয়েছে, আমি কাল সকাল দশটায় টাকা ফেরত পাঠিয়ে দিলাম
- Transcript (`d6bn-04__VivienneDev6__r0__pink10__bn`): এক মহিলা ফোন করে বলড় গুল করে আমার ফোন থে পাঁচ হাজার টাকা পাঠেছে।ামি কাল স্বকাল দষ্টায় টাকা ফেরে পাঠে দিলায়।

| Field | Outcome | Expected | Got (ASR) | Got (reference) | Diagnosis |
|---|---|---|---|---|---|
| scamType | fn | wrong_transfer | - | wrong_transfer | **asr**: ASR lost/changed: ফেরত পাঠিয়ে |
| paymentApp | fn | PhonePe | - | PhonePe | **asr**: ASR lost/changed: ফোনপেতে |
