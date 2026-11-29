# Turant pipeline eval: dev7_bn_84

Generated 2026-11-29T18:27:34.877Z. Extractor: `..\prototype\src\lib\extract.ts`. 42 cases, 24 ASR transcripts scored.
Speech: edge-tts Indian neural voices (2 per language, 3 for en) -> 16 kHz mono -> optional synthetic noise -> local Whisper large-v3-turbo (int8, OpenVINO) with the language token forced -> `extractFields` / `interpret` / `parseCorrection`. Fixed clock: Sat Nov 21 2026 12:00:00 GMT+0530 (India Standard Time).

## Headline

| Input | Runs | Case fully correct % | Unambiguous-only % | Field P | Field R | Field F1 | WER % | CER % |
|---|---|---|---|---|---|---|---|---|
| Reference text (perfect ASR) | 42 | 66.7 | 66.7 | 98.4 | 85.7 | 91.6 | - | - |
| ASR clean, normal rate | 0 | - | - | - | - | - | - | - |
| ASR noise 15 dB | 0 | - | - | - | - | - | - | - |
| ASR noise 5 dB | 0 | - | - | - | - | - | - | - |
| ASR rate -15% / +15% | 0 | - | - | - | - | - | - | - |
| ASR all (forced language) | 24 | 0.0 | 0.0 | 83.7 | 42.9 | 56.7 | 38.4 | 13.5 |

**Ceiling for extract.ts work alone** (every `extractor` and `extractor_form` error below fixed, ASR unchanged): -% of clean runs and 0.0% of all runs fully correct. Per language (clean): hi -%, en -%, bn -%, ta -%, te -%, mr -%, kn -%. The rest needs ASR changes.

"Case fully correct": every expected field right and nothing spurious. Field P/R/F1 are micro-averaged over all fields (a wrong value counts as both a false positive and a false negative). WER/CER are against the native-script reference after light normalisation; Whisper's choice of digits vs number words and Latin vs native script inflates them, so read WER as relative, not absolute.

## Per field

| Field | Support | Ref P | Ref R | Ref F1 | ASR-clean P | ASR-clean R | ASR-clean F1 | ASR-all F1 |
|---|---|---|---|---|---|---|---|---|
| amount | 42 | 97.6 | 97.6 | 97.6 | - | - | - | 6.3 |
| time | 21 | 95.2 | 95.2 | 95.2 | - | - | - | 95.7 |
| scamType | 35 | 100.0 | 62.9 | 77.2 | - | - | - | 51.9 |
| bank | 21 | 100.0 | 100.0 | 100.0 | - | - | - | 95.7 |
| paymentApp | 14 | 100.0 | 100.0 | 100.0 | - | - | - | 85.7 |
| utr | 0 | - | - | - | - | - | - | - |
| suspectUpi | 7 | 100.0 | 14.3 | 25.0 | - | - | - | - |
| suspectPhone | 7 | 100.0 | 100.0 | 100.0 | - | - | - | - |
| suspectAccount | 0 | - | - | - | - | - | - | - |
| intent | 0 | - | - | - | - | - | - | - |
| **micro** | 147 | 98.4 | 85.7 | 91.6 | - | - | - | 56.7 |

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
| clean | 12 | 0.0 | 59.4 | 36.6 | 11.3 |
| fast null dB | 3 | 0.0 | 46.2 | 47.2 | 19.9 |
| phone8k null dB | 3 | 0.0 | 63.2 | 32.9 | 10.0 |
| pink10 10 dB | 3 | 0.0 | 30.8 | 51.4 | 21.9 |
| slow null dB | 3 | 0.0 | 66.7 | 30.1 | 9.7 |

| SNR (clean = all base clips) | Runs | Fully correct % | Field F1 | WER % |
|---|---|---|---|---|
| clean | 21 | 0.0 | 59.6 | 36.6 |
| 10 dB | 3 | 0.0 | 30.8 | 51.4 |

| Voice (clean, normal rate) | Runs | Fully correct % | Field F1 | WER % | CER % |
|---|---|---|---|---|---|

| Rate (clean) | Runs | Fully correct % | Field F1 | WER % |
|---|---|---|---|---|
| +0% | 12 | 0.0 | 59.4 | 36.6 |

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
| all forced-language runs | 48 | 33 (69%) | 3 (6%) | 12 (25%) | 4 |
| clean | 40 | 27 (68%) | 3 (8%) | 10 (25%) | 3 |
| 10 dB | 8 | 6 (75%) | 0 (0%) | 2 (25%) | 1 |

| Field | Errors | asr | extractor_form | extractor |
|---|---|---|---|---|
| amount | 23 | 23 | 0 | 0 |
| scamType | 13 | 2 | 3 | 8 |
| suspectPhone | 4 | 4 | 0 | 0 |
| suspectUpi | 4 | 0 | 0 | 4 |
| paymentApp | 2 | 2 | 0 | 0 |
| time | 1 | 1 | 0 | 0 |
| bank | 1 | 1 | 0 | 0 |

| Lang | Errors | asr | extractor_form | extractor |
|---|---|---|---|---|
| bn | 48 | 33 | 3 | 12 |

## Biggest failure clusters (field x language x cause)

| # | Field | Lang | Cause | Outcome | Runs broken | Cases |
|---|---|---|---|---|---|---|
| 1 | amount | bn | asr | fn | 16 | d7bn-01 d7bn-02 d7bn-03 d7bn-04 d7bn-06 |
| 2 | scamType | bn | extractor | fn | 8 | d7bn-01 d7bn-06 |
| 3 | amount | bn | asr | wrong | 7 | d7bn-01 d7bn-05 d7bn-06 |
| 4 | suspectPhone | bn | asr | fn | 4 | d7bn-03 |
| 5 | suspectUpi | bn | extractor | fn | 4 | d7bn-06 |
| 6 | scamType | bn | extractor_form | fn | 3 | d7bn-02 |
| 7 | paymentApp | bn | asr | fn | 2 | d7bn-01 |
| 8 | scamType | bn | asr | fn | 2 | d7bn-02 d7bn-04 |
| 9 | time | bn | asr | fn | 1 | d7bn-02 |
| 10 | bank | bn | asr | fn | 1 | d7bn-04 |

## Worst 40 failures

Ranked by the share of a case's ASR runs (all voices, noise, rates) that are not fully correct, at most 6 per language. Transcript shown is one failing run (clean run first where possible).

### 1. d7bn-06 (story) - fails 100% of 4 runs, also fails on reference text

- Reference: বিদ্যুতের বিল দিতে হেল্পলাইন নম্বরে ফোন করলাম, ওরা ইউপিআই আইডি দিল রাহুল ডট বিল অ্যাট ওয়াই বি এল, আমি তিন হাজার ছশো টাকা পাঠিয়ে দিলাম
- Transcript (`d7bn-06__AvaDev7__r0__bn`): বিদ্যুতের বিল দিতে হেলপ লাইন নম্বরে ফোন করলাম অরা ইউপিআইডি দিল রাহুল ডবিল এট ওয়াইবিএল আমি তিন হাজার শোষো টাকা পাঠিয়ে দিলাম।

| Field | Outcome | Expected | Got (ASR) | Got (reference) | Diagnosis |
|---|---|---|---|---|---|
| amount | fn | 3600 | - | 3600 | **asr**: value not in the transcript |
| scamType | fn | fake_customer_care | - | - | **extractor**: fails on the reference text too (fn) |
| suspectUpi | fn | rahul.bill@ybl | - | - | **extractor**: fails on the reference text too (fn); ASR also lost the value |

### 2. d7bn-01 (story) - fails 100% of 4 runs, also fails on reference text

- Reference: কাল রাত এগারোটায় এক মহিলা ভিডিও কল করে রেকর্ড করল, ভাইরাল করার হুমকি দিল, আমি গুগল পে দিয়ে বারো হাজার পাঁচশো টাকা দিয়ে দিলাম
- Transcript (`d7bn-01__AvaDev7__r0__bn`): কাল রাত এগারোটায় এক মহিলা ভিডিও কল করে রেকর্ড করো ভাইরাল করার হুমকি দিল, আমি গোগোল পে দিয়ে বারো হাজার পাচ্য টাকা দিয়ে দিলাম।

| Field | Outcome | Expected | Got (ASR) | Got (reference) | Diagnosis |
|---|---|---|---|---|---|
| amount | fn | 12500 | - | 12500 | **asr**: value not in the transcript |
| scamType | fn | sextortion | - | - | **extractor**: fails on the reference text too (fn) |
| paymentApp | fn | Google Pay | - | Google Pay | **asr**: ASR lost/changed: গুগল |

### 3. d7bn-02 (story) - fails 100% of 4 runs

- Reference: মেসেজ এল প্যান কার্ড আপডেট না করলে অ্যাকাউন্ট বন্ধ হয়ে যাবে, লিঙ্ক খুললাম আর তিন ঘণ্টা আগে আমার পাঞ্জাব ন্যাশনাল ব্যাংক অ্যাকাউন্ট থেকে আটচল্লিশ হাজার টাকা কেটে গেল
- Transcript (`d7bn-02__AvaDev7__r0__bn`): মেসেজ-এল-প্যানকার্ড আপ্নেটনা করলে অ্যাকাউন্ড বন্ধ হয়ে যাবে, লিংক খুল্লাম আর তিন ঘন্টা আগে আমার পাঞ্জাব ন্যেশনাল ব্যাংক অ্যাকাউন্ট থেকে আচ্ছিলিস হাজার টাকা কেটে গেল।

| Field | Outcome | Expected | Got (ASR) | Got (reference) | Diagnosis |
|---|---|---|---|---|---|
| amount | fn | 48000 | - | 48000 | **asr**: value not in the transcript |
| scamType | fn | fake_kyc | - | fake_kyc | **extractor_form**: key words survive (প্যান কার্ড) but the extractor fails |

### 4. d7bn-03 (story) - fails 100% of 4 runs

- Reference: বিদ্যুৎ অফিসের লোক বলে একজন নয় চার পাঁচ ছয় এক দুই তিন শূন্য সাত আট থেকে ফোন করল, আমি ফোনপে দিয়ে সাত হাজার দুশো টাকা পাঠিয়ে দিলাম
- Transcript (`d7bn-03__AvaDev7__r0__bn`): বিদ্যুত অফিসের লোক বলে একজন নেক চার পাচ ছয় এক দুই-তিনসূর্ণ সাত আট থেকে ফোন করে আমি ফোন পেদিয়ে সাত হাজার দূষ্যটাকা পাঠিয়ে দিলাম।

| Field | Outcome | Expected | Got (ASR) | Got (reference) | Diagnosis |
|---|---|---|---|---|---|
| amount | fn | 7200 | - | 7200 | **asr**: value not in the transcript |
| suspectPhone | fn | 9456123078 | - | 9456123078 | **asr**: value not in the transcript |

### 5. d7bn-04 (story) - fails 100% of 4 runs

- Reference: টেলিগ্রামের ট্রেডিং গ্রুপে টাকা ডাবল করার কথা বলেছিল, আমি আমার এইচডিএফসি অ্যাকাউন্ট থেকে তিন লাখ পঁচাত্তর হাজার টাকা দিয়েছি
- Transcript (`d7bn-04__AvaDev7__r0__bn`): টেলিগ্রামের ট্রেডিং গ্রুপে টাকা ডাব্ল করার কথা বলেছিল, আমি আমার এইচডিফসি অ্যাকাউন্ট থেকে তিন লাগ-চাত্র হাজার টাকা দিয়েছি।

| Field | Outcome | Expected | Got (ASR) | Got (reference) | Diagnosis |
|---|---|---|---|---|---|
| amount | fn | 375000 | - | 375000 | **asr**: value not in the transcript |

### 6. d7bn-05 (story) - fails 100% of 4 runs

- Reference: আজ সকাল সোয়া নটায় এক ডেলিভারির লোক পার্সেলের জন্য ওটিপি চাইল, বলতেই আমার অ্যাক্সিস ব্যাংক অ্যাকাউন্ট থেকে নশো নিরানব্বই টাকা কেটে গেল
- Transcript (`d7bn-05__AvaDev7__r0__bn`): আজ সকাল সোয়ানোটায় এক ডেলিবারির লোক পার্সেলের জন্য অতিপিচাইল বলতেই আমার অ্যাক্সিস ব্যাংক অ্যাকাউন্ট থেকে নোষণ নিরানবই টাকা কে গেল।

| Field | Outcome | Expected | Got (ASR) | Got (reference) | Diagnosis |
|---|---|---|---|---|---|
| amount | wrong | 999 | 99 | 999 | **asr**: value not in the transcript |
