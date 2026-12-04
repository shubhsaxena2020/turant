# Turant pipeline eval: dev7_bn_94

Generated 2026-11-30T15:19:27.963Z. Extractor: `..\prototype\src\lib\extract.ts`. 42 cases, 24 ASR transcripts scored.
Speech: edge-tts Indian neural voices (2 per language, 3 for en) -> 16 kHz mono -> optional synthetic noise -> local Whisper large-v3-turbo (int8, OpenVINO) with the language token forced -> `extractFields` / `interpret` / `parseCorrection`. Fixed clock: Sat Nov 21 2026 12:00:00 GMT+0530 (India Standard Time).

## Headline

| Input | Runs | Case fully correct % | Unambiguous-only % | Field P | Field R | Field F1 | WER % | CER % |
|---|---|---|---|---|---|---|---|---|
| Reference text (perfect ASR) | 42 | 85.7 | 85.7 | 100.0 | 95.9 | 97.9 | - | - |
| ASR clean, normal rate | 0 | - | - | - | - | - | - | - |
| ASR noise 15 dB | 0 | - | - | - | - | - | - | - |
| ASR noise 5 dB | 0 | - | - | - | - | - | - | - |
| ASR rate -15% / +15% | 0 | - | - | - | - | - | - | - |
| ASR all (forced language) | 24 | 41.7 | 41.7 | 93.9 | 73.8 | 82.7 | 38.4 | 13.5 |

**Ceiling for extract.ts work alone** (every `extractor` and `extractor_form` error below fixed, ASR unchanged): -% of clean runs and 50.0% of all runs fully correct. Per language (clean): hi -%, en -%, bn -%, ta -%, te -%, mr -%, kn -%. The rest needs ASR changes.

"Case fully correct": every expected field right and nothing spurious. Field P/R/F1 are micro-averaged over all fields (a wrong value counts as both a false positive and a false negative). WER/CER are against the native-script reference after light normalisation; Whisper's choice of digits vs number words and Latin vs native script inflates them, so read WER as relative, not absolute.

## Per field

| Field | Support | Ref P | Ref R | Ref F1 | ASR-clean P | ASR-clean R | ASR-clean F1 | ASR-all F1 |
|---|---|---|---|---|---|---|---|---|
| amount | 42 | 100.0 | 100.0 | 100.0 | - | - | - | 66.7 |
| time | 21 | 100.0 | 100.0 | 100.0 | - | - | - | 95.7 |
| scamType | 35 | 100.0 | 100.0 | 100.0 | - | - | - | 91.9 |
| bank | 21 | 100.0 | 100.0 | 100.0 | - | - | - | 95.7 |
| paymentApp | 14 | 100.0 | 100.0 | 100.0 | - | - | - | 100.0 |
| utr | 0 | - | - | - | - | - | - | - |
| suspectUpi | 7 | 100.0 | 14.3 | 25.0 | - | - | - | - |
| suspectPhone | 7 | 100.0 | 100.0 | 100.0 | - | - | - | 40.0 |
| suspectAccount | 0 | - | - | - | - | - | - | - |
| intent | 0 | - | - | - | - | - | - | - |
| **micro** | 147 | 100.0 | 95.9 | 97.9 | - | - | - | 82.7 |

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
| clean | 12 | 41.7 | 84.2 | 36.6 | 11.3 |
| fast null dB | 3 | 33.3 | 82.4 | 47.2 | 19.9 |
| phone8k null dB | 3 | 66.7 | 95.2 | 32.9 | 10.0 |
| pink10 10 dB | 3 | 0.0 | 42.9 | 51.4 | 21.9 |
| slow null dB | 3 | 66.7 | 90.9 | 30.1 | 9.7 |

| SNR (clean = all base clips) | Runs | Fully correct % | Field F1 | WER % |
|---|---|---|---|---|
| clean | 21 | 47.6 | 86.8 | 36.6 |
| 10 dB | 3 | 0.0 | 42.9 | 51.4 |

| Voice (clean, normal rate) | Runs | Fully correct % | Field F1 | WER % | CER % |
|---|---|---|---|---|---|

| Rate (clean) | Runs | Fully correct % | Field F1 | WER % |
|---|---|---|---|---|
| +0% | 12 | 41.7 | 84.2 | 36.6 |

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
| all forced-language runs | 22 | 17 (77%) | 1 (5%) | 4 (18%) | 4 |
| clean | 15 | 11 (73%) | 1 (7%) | 3 (20%) | 3 |
| 10 dB | 7 | 6 (86%) | 0 (0%) | 1 (14%) | 1 |

| Field | Errors | asr | extractor_form | extractor |
|---|---|---|---|---|
| amount | 10 | 10 | 0 | 0 |
| suspectUpi | 4 | 0 | 0 | 4 |
| scamType | 3 | 2 | 1 | 0 |
| suspectPhone | 3 | 3 | 0 | 0 |
| time | 1 | 1 | 0 | 0 |
| bank | 1 | 1 | 0 | 0 |

| Lang | Errors | asr | extractor_form | extractor |
|---|---|---|---|---|
| bn | 22 | 17 | 1 | 4 |

## Biggest failure clusters (field x language x cause)

| # | Field | Lang | Cause | Outcome | Runs broken | Cases |
|---|---|---|---|---|---|---|
| 1 | amount | bn | asr | fn | 6 | d7bn-02 d7bn-03 d7bn-04 |
| 2 | amount | bn | asr | wrong | 4 | d7bn-05 d7bn-06 |
| 3 | suspectUpi | bn | extractor | fn | 4 | d7bn-06 |
| 4 | suspectPhone | bn | asr | fn | 3 | d7bn-03 |
| 5 | scamType | bn | asr | fn | 2 | d7bn-02 d7bn-04 |
| 6 | scamType | bn | extractor_form | fn | 1 | d7bn-02 |
| 7 | time | bn | asr | fn | 1 | d7bn-02 |
| 8 | bank | bn | asr | fn | 1 | d7bn-04 |

## Worst 40 failures

Ranked by the share of a case's ASR runs (all voices, noise, rates) that are not fully correct, at most 6 per language. Transcript shown is one failing run (clean run first where possible).

### 1. d7bn-06 (story) - fails 100% of 4 runs, also fails on reference text

- Reference: বিদ্যুতের বিল দিতে হেল্পলাইন নম্বরে ফোন করলাম, ওরা ইউপিআই আইডি দিল রাহুল ডট বিল অ্যাট ওয়াই বি এল, আমি তিন হাজার ছশো টাকা পাঠিয়ে দিলাম
- Transcript (`d7bn-06__AvaDev7__r0__bn`): বিদ্যুতের বিল দিতে হেলপ লাইন নম্বরে ফোন করলাম অরা ইউপিআইডি দিল রাহুল ডবিল এট ওয়াইবিএল আমি তিন হাজার শোষো টাকা পাঠিয়ে দিলাম।

| Field | Outcome | Expected | Got (ASR) | Got (reference) | Diagnosis |
|---|---|---|---|---|---|
| suspectUpi | fn | rahul.bill@ybl | - | - | **extractor**: fails on the reference text too (fn); ASR also lost the value |

### 2. d7bn-04 (story) - fails 75% of 4 runs

- Reference: টেলিগ্রামের ট্রেডিং গ্রুপে টাকা ডাবল করার কথা বলেছিল, আমি আমার এইচডিএফসি অ্যাকাউন্ট থেকে তিন লাখ পঁচাত্তর হাজার টাকা দিয়েছি
- Transcript (`d7bn-04__AvaDev7__r0__pink10__bn`): সেলিগ্রামের ট্রেডিং ভূপে টাকা ডাব্যাল করার কথা বলেছিল, আমি আমার এইচডিফসি অ্যাকাউন থেকে তিন লাফচাত্যর হাজার টাকা দিয়েছে।

| Field | Outcome | Expected | Got (ASR) | Got (reference) | Diagnosis |
|---|---|---|---|---|---|
| amount | fn | 375000 | - | 375000 | **asr**: value not in the transcript |
| scamType | fn | investment_task | - | investment_task | **asr**: ASR lost/changed: ডাবল |

### 3. d7bn-03 (story) - fails 75% of 4 runs

- Reference: বিদ্যুৎ অফিসের লোক বলে একজন নয় চার পাঁচ ছয় এক দুই তিন শূন্য সাত আট থেকে ফোন করল, আমি ফোনপে দিয়ে সাত হাজার দুশো টাকা পাঠিয়ে দিলাম
- Transcript (`d7bn-03__AvaDev7__r0__bn`): বিদ্যুত অফিসের লোক বলে একজন নেক চার পাচ ছয় এক দুই-তিনসূর্ণ সাত আট থেকে ফোন করে আমি ফোন পেদিয়ে সাত হাজার দূষ্যটাকা পাঠিয়ে দিলাম।

| Field | Outcome | Expected | Got (ASR) | Got (reference) | Diagnosis |
|---|---|---|---|---|---|
| suspectPhone | fn | 9456123078 | - | 9456123078 | **asr**: value not in the transcript |

### 4. d7bn-02 (story) - fails 50% of 4 runs

- Reference: মেসেজ এল প্যান কার্ড আপডেট না করলে অ্যাকাউন্ট বন্ধ হয়ে যাবে, লিঙ্ক খুললাম আর তিন ঘণ্টা আগে আমার পাঞ্জাব ন্যাশনাল ব্যাংক অ্যাকাউন্ট থেকে আটচল্লিশ হাজার টাকা কেটে গেল
- Transcript (`d7bn-02__HyunsuDev7__r0__bn`): মেসিজ-এল-প্যান্ড কার্ড অ্যাপডেট না করলে অ্যাকউন্ড বন্ধ হয়ে যাবে, লিংক খুল্লাম আর তিন ঘনটা আগে আমার পাঞ্জাব ন্যাশনাল ব্যাকউন থেকে আচ্চলি সাজার টাকা কেটে গেল।

| Field | Outcome | Expected | Got (ASR) | Got (reference) | Diagnosis |
|---|---|---|---|---|---|
| amount | fn | 48000 | - | 48000 | **asr**: value not in the transcript |
| scamType | fn | fake_kyc | - | fake_kyc | **extractor_form**: key words survive (প্যান কার্ড) but the extractor fails |

### 5. d7bn-05 (story) - fails 50% of 4 runs

- Reference: আজ সকাল সোয়া নটায় এক ডেলিভারির লোক পার্সেলের জন্য ওটিপি চাইল, বলতেই আমার অ্যাক্সিস ব্যাংক অ্যাকাউন্ট থেকে নশো নিরানব্বই টাকা কেটে গেল
- Transcript (`d7bn-05__HyunsuDev7__r0__bn`): আজ সকাল সোয়ান্টায় এক ডেলিভারির লোক পার্সেলের জন্য ওটিপিচাইল, বলতেই আমার এক্সিস ব্যাংক একউন একউন একথান নসূ নিরানবই তাকা কেটে গেল।

| Field | Outcome | Expected | Got (ASR) | Got (reference) | Diagnosis |
|---|---|---|---|---|---|
| amount | wrong | 999 | 99 | 999 | **asr**: value not in the transcript |
