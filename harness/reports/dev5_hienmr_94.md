# Turant pipeline eval: dev5_hienmr_94

Generated 2026-11-30T15:10:21.648Z. Extractor: `..\prototype\src\lib\extract.ts`. 42 cases, 72 ASR transcripts scored.
Speech: edge-tts Indian neural voices (2 per language, 3 for en) -> 16 kHz mono -> optional synthetic noise -> local Whisper large-v3-turbo (int8, OpenVINO) with the language token forced -> `extractFields` / `interpret` / `parseCorrection`. Fixed clock: Sat Nov 21 2026 12:00:00 GMT+0530 (India Standard Time).

## Headline

| Input | Runs | Case fully correct % | Unambiguous-only % | Field P | Field R | Field F1 | WER % | CER % |
|---|---|---|---|---|---|---|---|---|
| Reference text (perfect ASR) | 42 | 100.0 | 100.0 | 100.0 | 100.0 | 100.0 | - | - |
| ASR clean, normal rate | 0 | - | - | - | - | - | - | - |
| ASR noise 15 dB | 0 | - | - | - | - | - | - | - |
| ASR noise 5 dB | 0 | - | - | - | - | - | - | - |
| ASR rate -15% / +15% | 0 | - | - | - | - | - | - | - |
| ASR all (forced language) | 72 | 80.6 | 80.6 | 96.0 | 91.9 | 93.9 | 75.2 | 79.7 |

**Ceiling for extract.ts work alone** (every `extractor` and `extractor_form` error below fixed, ASR unchanged): -% of clean runs and 80.6% of all runs fully correct. Per language (clean): hi -%, en -%, bn -%, ta -%, te -%, mr -%, kn -%. The rest needs ASR changes.

"Case fully correct": every expected field right and nothing spurious. Field P/R/F1 are micro-averaged over all fields (a wrong value counts as both a false positive and a false negative). WER/CER are against the native-script reference after light normalisation; Whisper's choice of digits vs number words and Latin vs native script inflates them, so read WER as relative, not absolute.

## Per field

| Field | Support | Ref P | Ref R | Ref F1 | ASR-clean P | ASR-clean R | ASR-clean F1 | ASR-all F1 |
|---|---|---|---|---|---|---|---|---|
| amount | 39 | 100.0 | 100.0 | 100.0 | - | - | - | 88.1 |
| time | 22 | 100.0 | 100.0 | 100.0 | - | - | - | 95.0 |
| scamType | 34 | 100.0 | 100.0 | 100.0 | - | - | - | 99.1 |
| bank | 21 | 100.0 | 100.0 | 100.0 | - | - | - | 100.0 |
| paymentApp | 17 | 100.0 | 100.0 | 100.0 | - | - | - | 98.2 |
| utr | 0 | - | - | - | - | - | - | - |
| suspectUpi | 1 | 100.0 | 100.0 | 100.0 | - | - | - | - |
| suspectPhone | 3 | 100.0 | 100.0 | 100.0 | - | - | - | 66.7 |
| suspectAccount | 0 | - | - | - | - | - | - | - |
| intent | 0 | - | - | - | - | - | - | - |
| **micro** | 137 | 100.0 | 100.0 | 100.0 | - | - | - | 93.9 |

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
| clean | 36 | 86.1 | 94.8 | 74.9 | 79.5 |
| fast null dB | 9 | 77.8 | 92.0 | 73.5 | 81.3 |
| phone8k null dB | 9 | 100.0 | 100.0 | 75.3 | 77.6 |
| pink10 10 dB | 9 | 44.4 | 85.7 | 75.5 | 82.3 |
| slow null dB | 9 | 77.8 | 92.3 | 77.2 | 78.5 |

| SNR (clean = all base clips) | Runs | Fully correct % | Field F1 | WER % |
|---|---|---|---|---|
| clean | 63 | 85.7 | 94.9 | 75.1 |
| 10 dB | 9 | 44.4 | 85.7 | 75.5 |

| Voice (clean, normal rate) | Runs | Fully correct % | Field F1 | WER % | CER % |
|---|---|---|---|---|---|

| Rate (clean) | Runs | Fully correct % | Field F1 | WER % |
|---|---|---|---|---|
| +0% | 36 | 86.1 | 94.8 | 74.9 |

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
| all forced-language runs | 20 | 20 (100%) | 0 (0%) | 0 (0%) | 0 |
| clean | 14 | 14 (100%) | 0 (0%) | 0 (0%) | 0 |
| 10 dB | 6 | 6 (100%) | 0 (0%) | 0 (0%) | 0 |

| Field | Errors | asr | extractor_form | extractor |
|---|---|---|---|---|
| amount | 10 | 10 | 0 | 0 |
| suspectUpi | 4 | 4 | 0 | 0 |
| suspectPhone | 2 | 2 | 0 | 0 |
| time | 2 | 2 | 0 | 0 |
| paymentApp | 1 | 1 | 0 | 0 |
| scamType | 1 | 1 | 0 | 0 |

| Lang | Errors | asr | extractor_form | extractor |
|---|---|---|---|---|
| hi | 4 | 4 | 0 | 0 |
| en | 8 | 8 | 0 | 0 |
| mr | 8 | 8 | 0 | 0 |

## Biggest failure clusters (field x language x cause)

| # | Field | Lang | Cause | Outcome | Runs broken | Cases |
|---|---|---|---|---|---|---|
| 1 | amount | en | asr | wrong | 4 | d5en-02 d5en-04 |
| 2 | suspectUpi | en | asr | fn | 4 | d5en-04 |
| 3 | amount | mr | asr | fn | 3 | d5mr-01 d5mr-02 |
| 4 | suspectPhone | hi | asr | fn | 2 | d5hi-04 |
| 5 | amount | mr | asr | wrong | 2 | d5mr-03 |
| 6 | time | mr | asr | wrong | 2 | d5mr-03 |
| 7 | amount | hi | asr | fp | 1 | d5hi-04 |
| 8 | paymentApp | hi | asr | fn | 1 | d5hi-06 |
| 9 | scamType | mr | asr | fn | 1 | d5mr-04 |

## Worst 40 failures

Ranked by the share of a case's ASR runs (all voices, noise, rates) that are not fully correct, at most 6 per language. Transcript shown is one failing run (clean run first where possible).

### 1. d5en-04 (story) - fails 100% of 4 runs

- Reference: The fraudster's UPI ID is priya dot refund at oksbi, I sent him 1,250 rupees
- Transcript (`d5en-04__NeerjaDev5__r0__en`): The fraudsters UPI ID is priya dot refund at OXB. I sent him 120050 rupees.

| Field | Outcome | Expected | Got (ASR) | Got (reference) | Diagnosis |
|---|---|---|---|---|---|
| amount | wrong | 1250 | 120050 | 1250 | **asr**: value not in the transcript |
| suspectUpi | fn | priya.refund@oksbi | - | priya.refund@oksbi | **asr**: value not in the transcript |

### 2. d5mr-03 (story) - fails 50% of 4 runs

- Reference: काल रात्री दहा वाजता कस्टमर केअर म्हणून फोन आला, एसबीआय खात्यातून सत्तावीस हजार रुपये गेले
- Transcript (`d5mr-03__ManoharDev5__r0__mr`): Kaal raatri daaha vaarshata customer care manoon phone aala SBI khaatiyaatun satta bis hazaar rupe ke lie.

| Field | Outcome | Expected | Got (ASR) | Got (reference) | Diagnosis |
|---|---|---|---|---|---|
| amount | wrong | 27000 | 20000 | 27000 | **asr**: value not in the transcript |
| time | wrong | -1d 22:00 (840 min ago) | -1d 12:00 (1440 min ago) | -1d 22:00 (840 min ago) | **asr**: ASR lost/changed: रात्री |

### 3. d5hi-04 (story) - fails 50% of 4 runs

- Reference: जिस नंबर से केवाईसी अपडेट का कॉल आया वो था नौ आठ सात शून्य एक दो तीन चार पाँच छह
- Transcript (`d5hi-04__SwaraDev5__r0__hi`): Jis number se KYC update ka call aaya vah tha nau aath saat shoony ek do tin chaar paanch hai.

| Field | Outcome | Expected | Got (ASR) | Got (reference) | Diagnosis |
|---|---|---|---|---|---|
| suspectPhone | fn | 9870123456 | - | 9870123456 | **asr**: value not in the transcript |

### 4. d5mr-01 (story) - fails 50% of 4 runs

- Reference: दहा मिनिटांपूर्वी फोनपे वरून आठशे रुपये कापले गेले
- Transcript (`d5mr-01__AarohiDev5__r0__mr`): Dahaan mini taang poorvi phone par varun aaj se rupe kaaple ke lie.

| Field | Outcome | Expected | Got (ASR) | Got (reference) | Diagnosis |
|---|---|---|---|---|---|
| amount | fn | 800 | - | 800 | **asr**: value not in the transcript |

### 5. d5hi-06 (story) - fails 25% of 4 runs

- Reference: वीडियो कॉल पर रिकॉर्ड करके धमकी दे रहे हैं, मैंने फोनपे से नौ सौ निन्यानवे रुपये भेज दिए
- Transcript (`d5hi-06__MadhurDev5__r0__pink10__hi`): Video call par record karke hamki de rahe hain. Mainne phone par ise nau sau ninyaanve rupe bhej die.

| Field | Outcome | Expected | Got (ASR) | Got (reference) | Diagnosis |
|---|---|---|---|---|---|
| paymentApp | fn | PhonePe | - | PhonePe | **asr**: ASR lost/changed: फोनपे |

### 6. d5en-02 (story) - fails 25% of 4 runs

- Reference: I invested four lakh twenty thousand rupees in a task based job on Telegram from my ICICI account
- Transcript (`d5en-02__NeerjaDev5__r0__pink10__en`): I invested 40000 rupees in a task based job on Telegram from my ICICI account.

| Field | Outcome | Expected | Got (ASR) | Got (reference) | Diagnosis |
|---|---|---|---|---|---|
| amount | wrong | 420000 | 40000 | 420000 | **asr**: value not in the transcript |

### 7. d5mr-02 (story) - fails 25% of 4 runs

- Reference: टेलिग्रामवर टास्क देऊन गुंतवणूक करायला सांगितली, मी कोटक खात्यातून एक लाख ऐंशी हजार रुपये भरले
- Transcript (`d5mr-02__ManoharDev5__r0__fast__mr`): Telegram varsh task devun guntanon ka raayla sanjit li. Meekotak khaatiyaatun ek laakh aainshi hazaar rupe bhar le.

| Field | Outcome | Expected | Got (ASR) | Got (reference) | Diagnosis |
|---|---|---|---|---|---|
| amount | fn | 180000 | - | 180000 | **asr**: value not in the transcript |

### 8. d5mr-04 (story) - fails 25% of 4 runs

- Reference: ओटीपी सांगितल्यावर एचडीएफसी खात्यातून सहा हजार चारशे रुपये डेबिट झाले
- Transcript (`d5mr-04__ManoharDev5__r0__pink10__mr`): Utti ki sandip liyaabar HDFC khaatiyaatoon saahab hazaar chaar se rupe debit jale.

| Field | Outcome | Expected | Got (ASR) | Got (reference) | Diagnosis |
|---|---|---|---|---|---|
| scamType | fn | otp_shared | - | otp_shared | **asr**: ASR lost/changed: ओटीपी |
