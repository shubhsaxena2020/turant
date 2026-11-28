# Turant pipeline eval: dev4_lv3_69

Generated 2026-11-28T23:18:10.702Z. Extractor: `..\prototype\src\lib\extract.ts`. 280 cases, 224 ASR transcripts scored.
Speech: edge-tts Indian neural voices (2 per language, 3 for en) -> 16 kHz mono -> optional synthetic noise -> local Whisper large-v3-turbo (int8, OpenVINO) with the language token forced -> `extractFields` / `interpret` / `parseCorrection`. Fixed clock: Sat Nov 21 2026 12:00:00 GMT+0530 (India Standard Time).

## Headline

| Input | Runs | Case fully correct % | Unambiguous-only % | Field P | Field R | Field F1 | WER % | CER % |
|---|---|---|---|---|---|---|---|---|
| Reference text (perfect ASR) | 280 | 100.0 | 100.0 | 100.0 | 100.0 | 100.0 | - | - |
| ASR clean, normal rate | 0 | - | - | - | - | - | - | - |
| ASR noise 15 dB | 0 | - | - | - | - | - | - | - |
| ASR noise 5 dB | 0 | - | - | - | - | - | - | - |
| ASR rate -15% / +15% | 0 | - | - | - | - | - | - | - |
| ASR all (forced language) | 224 | 40.6 | 40.6 | 93.9 | 70.7 | 80.7 | 58.7 | 34.4 |

**Ceiling for extract.ts work alone** (every `extractor` and `extractor_form` error below fixed, ASR unchanged): -% of clean runs and 43.8% of all runs fully correct. Per language (clean): hi -%, en -%, bn -%, ta -%, te -%, mr -%, kn -%. The rest needs ASR changes.

"Case fully correct": every expected field right and nothing spurious. Field P/R/F1 are micro-averaged over all fields (a wrong value counts as both a false positive and a false negative). WER/CER are against the native-script reference after light normalisation; Whisper's choice of digits vs number words and Latin vs native script inflates them, so read WER as relative, not absolute.

## Per field

| Field | Support | Ref P | Ref R | Ref F1 | ASR-clean P | ASR-clean R | ASR-clean F1 | ASR-all F1 |
|---|---|---|---|---|---|---|---|---|
| amount | 166 | 100.0 | 100.0 | 100.0 | - | - | - | 74.3 |
| time | 113 | 100.0 | 100.0 | 100.0 | - | - | - | 82.1 |
| scamType | 81 | 100.0 | 100.0 | 100.0 | - | - | - | 82.0 |
| bank | 97 | 100.0 | 100.0 | 100.0 | - | - | - | 92.4 |
| paymentApp | 29 | 100.0 | 100.0 | 100.0 | - | - | - | 82.2 |
| utr | 21 | 100.0 | 100.0 | 100.0 | - | - | - | 62.9 |
| suspectUpi | 16 | 100.0 | 100.0 | 100.0 | - | - | - | 80.0 |
| suspectPhone | 29 | 100.0 | 100.0 | 100.0 | - | - | - | 100.0 |
| suspectAccount | 7 | 100.0 | 100.0 | 100.0 | - | - | - | - |
| intent | 7 | 100.0 | 100.0 | 100.0 | - | - | - | - |
| **micro** | 566 | 100.0 | 100.0 | 100.0 | - | - | - | 80.7 |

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
| clean | 112 | 42.0 | 81.7 | 57.0 | 33.6 |
| fast null dB | 28 | 35.7 | 76.6 | 63.4 | 42.2 |
| phone8k null dB | 28 | 50.0 | 83.4 | 62.1 | 37.8 |
| pink10 10 dB | 28 | 35.7 | 80.7 | 60.1 | 31.1 |
| slow null dB | 28 | 35.7 | 77.7 | 55.6 | 29.9 |

| SNR (clean = all base clips) | Runs | Fully correct % | Field F1 | WER % |
|---|---|---|---|---|
| clean | 196 | 41.3 | 80.7 | 58.5 |
| 10 dB | 28 | 35.7 | 80.7 | 60.1 |

| Voice (clean, normal rate) | Runs | Fully correct % | Field F1 | WER % | CER % |
|---|---|---|---|---|---|

| Rate (clean) | Runs | Fully correct % | Field F1 | WER % |
|---|---|---|---|---|
| +0% | 112 | 42.0 | 81.7 | 57.0 |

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
| all forced-language runs | 207 | 182 (88%) | 25 (12%) | 0 (0%) | 0 |
| clean | 180 | 155 (86%) | 25 (14%) | 0 (0%) | 0 |
| 10 dB | 27 | 27 (100%) | 0 (0%) | 0 (0%) | 0 |

| Field | Errors | asr | extractor_form | extractor |
|---|---|---|---|---|
| amount | 73 | 69 | 4 | 0 |
| time | 41 | 37 | 4 | 0 |
| scamType | 36 | 36 | 0 | 0 |
| paymentApp | 23 | 15 | 8 | 0 |
| bank | 13 | 11 | 2 | 0 |
| utr | 13 | 6 | 7 | 0 |
| suspectUpi | 8 | 8 | 0 | 0 |

| Lang | Errors | asr | extractor_form | extractor |
|---|---|---|---|---|
| hi | 11 | 8 | 3 | 0 |
| en | 39 | 37 | 2 | 0 |
| bn | 41 | 34 | 7 | 0 |
| ta | 26 | 21 | 5 | 0 |
| te | 40 | 35 | 5 | 0 |
| mr | 19 | 18 | 1 | 0 |
| kn | 31 | 29 | 2 | 0 |

## Biggest failure clusters (field x language x cause)

| # | Field | Lang | Cause | Outcome | Runs broken | Cases |
|---|---|---|---|---|---|---|
| 1 | time | te | asr | fn | 12 | te-02 te-10 te-12 te-16 |
| 2 | time | en | asr | fn | 11 | en-02 en-04 en-16 |
| 3 | amount | kn | asr | fn | 11 | kn-08 kn-10 kn-14 kn-16 |
| 4 | amount | en | asr | fn | 10 | en-02 en-04 en-12 en-16 |
| 5 | amount | bn | asr | wrong | 8 | bn-02 bn-04 bn-06 bn-12 bn-14 |
| 6 | amount | te | asr | fn | 8 | te-08 te-10 te-14 te-16 |
| 7 | scamType | mr | asr | fn | 8 | mr-08 mr-16 |
| 8 | amount | bn | asr | fn | 7 | bn-04 bn-06 bn-08 bn-10 |
| 9 | scamType | en | asr | fn | 6 | en-02 en-16 |
| 10 | scamType | bn | asr | fn | 6 | bn-08 bn-16 |
| 11 | scamType | ta | asr | fn | 6 | ta-06 ta-16 |
| 12 | amount | mr | asr | wrong | 6 | mr-04 mr-06 |
| 13 | paymentApp | bn | extractor_form | fn | 5 | bn-02 bn-08 |
| 14 | scamType | te | asr | fn | 5 | te-08 te-16 |
| 15 | amount | hi | asr | wrong | 4 | hi-02 |
| 16 | paymentApp | en | asr | fn | 4 | en-04 |
| 17 | amount | en | asr | wrong | 4 | en-04 en-12 |
| 18 | suspectUpi | bn | asr | fn | 4 | bn-10 |
| 19 | time | ta | extractor_form | fn | 4 | ta-10 |
| 20 | amount | ta | asr | fn | 4 | ta-12 ta-16 |
| 21 | utr | ta | asr | fn | 4 | ta-14 |
| 22 | paymentApp | te | asr | fn | 4 | te-02 |
| 23 | time | te | asr | wrong | 4 | te-04 |
| 24 | utr | te | extractor_form | fn | 4 | te-14 |
| 25 | suspectUpi | kn | asr | fn | 4 | kn-10 |
| 26 | bank | kn | asr | fn | 4 | kn-16 |
| 27 | paymentApp | hi | extractor_form | fn | 3 | hi-08 |
| 28 | time | bn | asr | fn | 3 | bn-02 bn-10 bn-12 |
| 29 | paymentApp | bn | asr | fn | 3 | bn-02 bn-04 bn-08 |
| 30 | bank | bn | asr | fn | 3 | bn-16 |

## Worst 40 failures

Ranked by the share of a case's ASR runs (all voices, noise, rates) that are not fully correct, at most 6 per language. Transcript shown is one failing run (clean run first where possible).

### 1. en-02 (story) - fails 100% of 4 runs

- Reference: Mere account se paanch hazaar rupaye kat gaye, das minute pehle ek aadmi ne bola KYC update karo, SBI ka account hai
- Transcript (`en-02__EmmaDev4__r0__en`): Mir account se panc haza rupa e kat gej. Das minute pelie ka admin nebola ka ysilonce update karo. SBiK account hai.

| Field | Outcome | Expected | Got (ASR) | Got (reference) | Diagnosis |
|---|---|---|---|---|---|
| amount | fn | 5000 | - | 5000 | **asr**: value not in the transcript |
| scamType | fn | fake_kyc | - | fake_kyc | **asr**: ASR lost/changed: KYC |
| bank | fn | State Bank of India (SBI) | - | State Bank of India (SBI) | **extractor_form**: key words survive (SBI) but the extractor fails |

### 2. en-04 (story) - fails 100% of 4 runs

- Reference: Bhaiya paanch... nahi nahi chhe hazaar rupaye gaye hai, PhonePe se, abhi abhi
- Transcript (`en-04__WilliamDev4__r0__en`): Bye-bye.

| Field | Outcome | Expected | Got (ASR) | Got (reference) | Diagnosis |
|---|---|---|---|---|---|
| amount | fn | 6000 | - | 6000 | **asr**: value not in the transcript |
| time | fn | today 12:00 (0 min ago) | - | today 12:00 (0 min ago) | **asr**: ASR lost/changed: abhi |
| paymentApp | fn | PhonePe | - | PhonePe | **asr**: ASR lost/changed: PhonePe |

### 3. en-16 (story) - fails 100% of 4 runs

- Reference: Aaj subah 10 baje ek message aaya, QR scan karne ko bola, scan kiya aur dhai hazaar rupaye chale gaye
- Transcript (`en-16__WilliamDev4__r0__en`): Thank you.

| Field | Outcome | Expected | Got (ASR) | Got (reference) | Diagnosis |
|---|---|---|---|---|---|
| amount | fn | 2500 | - | 2500 | **asr**: value not in the transcript |
| time | fn | today 10:00 (120 min ago) | - | today 10:00 (120 min ago) | **asr**: ASR lost/changed: 10 baje |
| scamType | fn | qr_scan | - | qr_scan | **asr**: ASR lost/changed: scan |

### 4. kn-16 (story) - fails 100% of 4 runs

- Reference: ನನ್ನ account ಇಂದ 20,000 rupees debit ಆಯ್ತು, ICICI bank, ಒಂದು ಗಂಟೆ ಹಿಂದೆ customer care ಗೆ ಕಾಲ್ ಮಾಡಿದ್ದೆ
- Transcript (`kn-16__WilliamDev4__r0__kn`): ನನ್ನ ಅಕಾಂಟ್ ಇಂದ ಇಪ್ಪತ್ತು ಸಾವಿರ್ ರುಪಿಸ್ ದೇಬಿಟ್ ಆಯತು ಆಯ್ಸಿಯಾಯಿಸಿಯಾಯಿ ಬೇಂಕ್ ಒಂದು ಗಂಟೆ ಹಿಂದೆ ಕಸ್ತಮಕೆಯಗೆ ಕಾಲ್ ಮಾಡಿದ್ದೆ.

| Field | Outcome | Expected | Got (ASR) | Got (reference) | Diagnosis |
|---|---|---|---|---|---|
| amount | fn | 20000 | - | 20000 | **asr**: value not in the transcript |
| scamType | fn | fake_customer_care | - | fake_customer_care | **asr**: ASR lost/changed: customer care |
| bank | fn | ICICI Bank | - | ICICI Bank | **asr**: ASR lost/changed: ICICI |

### 5. bn-08 (story) - fails 100% of 4 runs

- Reference: একটা ভিডিও কল এসেছিল, রেকর্ড করে এখন ব্ল্যাকমেইল করছে, পেটিএম দিয়ে পনেরো হাজার টাকা দিয়ে দিয়েছি
- Transcript (`bn-08__WilliamDev4__r0__bn`): ্রে একটা ঵িডিও কল এশে ছিলো, রেকোড করে এখন ব্লাক্মেল করছে, পেটিয়ম দিয়ে পনেরো হাজার টাকা দিয়ে দিয়েছি.

| Field | Outcome | Expected | Got (ASR) | Got (reference) | Diagnosis |
|---|---|---|---|---|---|
| scamType | fn | sextortion | - | sextortion | **asr**: ASR lost/changed: ব্ল্যাকমেইল |
| paymentApp | fn | Paytm | - | Paytm | **extractor_form**: near-spelling variant of: পেটিএম |

### 6. te-16 (story) - fails 100% of 4 runs

- Reference: నా account నుండి 20,000 rupees debit అయిపోయాయి, ICICI bank, ఒక గంట క్రితం customer care కి కాల్ చేశాను
- Transcript (`te-16__WilliamDev4__r0__te`): ನಾ ಅಕಾಂಟ್ జುಂಡಿ 20,000 రುಪಿಸ್ దೇబిట ఏపోయాయి ICICI బంక్ ఒక గంట కృతమ్ కస్టుమా కేయకి కాల్ చేసాను.

| Field | Outcome | Expected | Got (ASR) | Got (reference) | Diagnosis |
|---|---|---|---|---|---|
| amount | fn | 20000 | - | 20000 | **extractor_form**: value is in the transcript but not parsed |
| time | fn | today 11:00 (60 min ago) | - | today 11:00 (60 min ago) | **asr**: ASR lost/changed: క్రితం |
| scamType | fn | fake_customer_care | - | fake_customer_care | **asr**: ASR lost/changed: customer care |

### 7. bn-10 (story) - fails 100% of 4 runs

- Reference: আমি UPI ID rahul dot kyc at ybl এ আট হাজার টাকা পাঠিয়েছি, কুড়ি মিনিট আগে
- Transcript (`bn-10__EmmaDev4__r0__bn`): A-me উপি এদ Rahal.Kick at Yable এ 8000 টাকা পাঠিয়েছি, কুডি মিনিট আগে.

| Field | Outcome | Expected | Got (ASR) | Got (reference) | Diagnosis |
|---|---|---|---|---|---|
| suspectUpi | fn | rahul.kyc@ybl | - | rahul.kyc@ybl | **asr**: value not in the transcript |

### 8. te-02 (story) - fails 100% of 4 runs

- Reference: అన్నా త్వరగా, నా అకౌంట్ నుండి ఐదు వేల రూపాయలు పోయాయి, ఫోన్‌పే ద్వారా, ఇప్పుడే జరిగింది
- Transcript (`te-02__EmmaDev4__r0__te`): ಅನ್ನತ್ జಾರಗ ನ ಅಕೋಂಟ್ జುಂಡಿ 5000 రೂಪಾಯಲు జಾರಗ జಾರಗ జಾರಗ జಾರಗ జಾರಗ జಾರಗ జಾರಗ జಾರಗ జಾರಗ జಾರಗ జಾರಗ జಾರಗ జಾರಗ జಾರಗ జಾರಗ జಾರಗ జಾರಗ జಾರಗ జಾರಗ జಾರಗ జಾರಗ జಾರಗ జಾರಗ జಾರಗ జಾರಗ జಾರಗ జಾರಗ జಾರಗ జಾರಗ జಾರಗ జಾರಗ జಾರಗ జಾರಗ జಾರಗ జಾರಗ జಾರಗ జಾರಗ జಾರಗ జಾರಗ జಾರಗ జಾರಗ జಾರಗ జಾರ

| Field | Outcome | Expected | Got (ASR) | Got (reference) | Diagnosis |
|---|---|---|---|---|---|
| time | fn | today 12:00 (0 min ago) | - | today 12:00 (0 min ago) | **asr**: ASR lost/changed: ఇప్పుడే |
| paymentApp | fn | PhonePe | - | PhonePe | **asr**: ASR lost/changed: ఫోన్‌పే |

### 9. kn-14 (story) - fails 100% of 4 runs

- Reference: UPI ರೆಫರೆನ್ಸ್ ನಂಬರ್ 4 0 3 2 1 8 7 6 5 4 3 2, ಐದು ಸಾವಿರ ರೂಪಾಯಿ ಹೋಯಿತು
- Transcript (`kn-14__EmmaDev4__r0__kn`): UPI Reference Number 403218 765432500

| Field | Outcome | Expected | Got (ASR) | Got (reference) | Diagnosis |
|---|---|---|---|---|---|
| amount | fn | 5000 | - | 5000 | **asr**: value not in the transcript |
| utr | fn | 403218765432 | - | 403218765432 | **extractor_form**: value is in the transcript but not parsed |

### 10. te-14 (story) - fails 100% of 4 runs

- Reference: UPI రిఫరెన్స్ నంబర్ 4 0 3 2 1 8 7 6 5 4 3 2, ఐదు వేల రూపాయలు పోయాయి
- Transcript (`te-14__EmmaDev4__r0__te`): UPI reference no. 403218 7654325000 రూపాయలు పోయాఈ

| Field | Outcome | Expected | Got (ASR) | Got (reference) | Diagnosis |
|---|---|---|---|---|---|
| amount | wrong | 5000 | 403218 | 5000 | **asr**: value not in the transcript |
| utr | fn | 403218765432 | - | 403218765432 | **extractor_form**: value is in the transcript but not parsed |

### 11. kn-10 (story) - fails 100% of 4 runs

- Reference: UPI ID rahul dot kyc at ybl ಗೆ ಎಂಟು ಸಾವಿರ ರೂಪಾಯಿ ಕಳುಹಿಸಿದೆ, ಇಪ್ಪತ್ತು ನಿಮಿಷಗಳ ಹಿಂದೆ
- Transcript (`kn-10__EmmaDev4__r0__kn`): ಯುಪಿಯಾಯಿಡಿ ರಾಹೂಲ್ ಡಾಟ್ ಕೇವಾಯಸಿ ಅತ್ ವಾಯಬಿಲ್ಗೆ ಎಂಟು ಸಾವಿರ ರೂಪಾಯಿ ಕಳುಹಿಸಿದೆ, ಇಪ್ಪತ್ತು ನಿಮಿಷಗಳ ಹಿಂದೆ.

| Field | Outcome | Expected | Got (ASR) | Got (reference) | Diagnosis |
|---|---|---|---|---|---|
| scamType | fp | - | fake_kyc | - | **asr**: spurious value from a mis-recognised transcript |
| suspectUpi | fn | rahul.kyc@ybl | - | rahul.kyc@ybl | **asr**: value not in the transcript |

### 12. bn-02 (story) - fails 100% of 4 runs

- Reference: দাদা তাড়াতাড়ি, আমার স্টেট ব্যাংক থেকে সাড়ে তিন হাজার টাকা চলে গেছে, ফোনপে দিয়ে, এইমাত্র
- Transcript (`bn-02__EmmaDev4__r0__bn`): Dada Tara Tari, Amar State Bank Theke 3,500 টাকা চলে গাছে, ফন পে দিয়ে এই মাত্রো

| Field | Outcome | Expected | Got (ASR) | Got (reference) | Diagnosis |
|---|---|---|---|---|---|
| paymentApp | fn | PhonePe | - | PhonePe | **extractor_form**: near-spelling variant of: ফোনপে |

### 13. ta-10 (story) - fails 100% of 4 runs

- Reference: UPI ID rahul dot kyc at ybl க்கு எட்டாயிரம் ரூபாய் அனுப்பினேன், இருபது நிமிஷத்துக்கு முன்னாடி
- Transcript (`ta-10__EmmaDev4__r0__ta`): upiid rahul.kyc at ybl.com 80000 ரூபாய் அனுப்பினேன் 20 நிமிசத்துக்கு முன்னாடி.

| Field | Outcome | Expected | Got (ASR) | Got (reference) | Diagnosis |
|---|---|---|---|---|---|
| amount | wrong | 8000 | 80000 | 8000 | **asr**: value not in the transcript |
| time | fn | today 11:40 (20 min ago) | - | today 11:40 (20 min ago) | **extractor_form**: near-spelling variant of: நிமிஷத்துக்கு |

### 14. bn-16 (story) - fails 100% of 4 runs

- Reference: আমার account থেকে 20,000 টাকা debit হয়ে গেছে, ICICI bank, এক ঘণ্টা আগে customer care এ ফোন করেছিলাম
- Transcript (`bn-16__WilliamDev4__r0__bn`): আমার একখান থেকে বিশ হাজার টাকা ডিবেট হয়ে গাছে, ইসিসি বাংক এক ঘন্টা আগে কস্টমার খের এ ফন করে ছিলাম.

| Field | Outcome | Expected | Got (ASR) | Got (reference) | Diagnosis |
|---|---|---|---|---|---|
| scamType | fn | fake_customer_care | - | fake_customer_care | **asr**: ASR lost/changed: customer care |

### 15. ta-14 (story) - fails 100% of 4 runs

- Reference: UPI ரெஃபரன்ஸ் நம்பர் 4 0 3 2 1 8 7 6 5 4 3 2, ஐயாயிரம் ரூபாய் போச்சு
- Transcript (`ta-14__EmmaDev4__r0__ta`): UPI Rearance Number 4.3218765432, 5000 ரூபாய் போச்சு.

| Field | Outcome | Expected | Got (ASR) | Got (reference) | Diagnosis |
|---|---|---|---|---|---|
| utr | fn | 403218765432 | - | 403218765432 | **asr**: value not in the transcript |

### 16. ta-16 (story) - fails 100% of 4 runs

- Reference: என் account-ல இருந்து 20,000 rupees debit ஆயிடுச்சு, ICICI bank, ஒரு மணி நேரத்துக்கு முன்னாடி customer care-க்கு கால் பண்ணேன்
- Transcript (`ta-16__WilliamDev4__r0__ta`): என் அக்காண்டில இருந்த இருபதாயரம் ருபீஸ் டெவிட் ஆயிடிச்சு, ICICI பேங்க், ஒரு மணி நிரத்துக்கு முன்னாடி கஸ்ம கேர்க்கு கால் பண்ணேன்.

| Field | Outcome | Expected | Got (ASR) | Got (reference) | Diagnosis |
|---|---|---|---|---|---|
| amount | fn | 20000 | - | 20000 | **asr**: value not in the transcript |
| scamType | fn | fake_customer_care | - | fake_customer_care | **asr**: ASR lost/changed: customer care-க்கு |

### 17. mr-08 (story) - fails 100% of 4 runs

- Reference: एक व्हिडिओ कॉल आला, रेकॉर्ड करून आता ब्लॅकमेल करत आहेत, पेटीएमवरून पंधरा हजार रुपये दिले
- Transcript (`mr-08__WilliamDev4__r0__mr`): एक विडियो कॉल आला रेकॉर्ड करून आता बलकमेल करता हेत पेटी एमवरून 15,000 रुपे दिले

| Field | Outcome | Expected | Got (ASR) | Got (reference) | Diagnosis |
|---|---|---|---|---|---|
| scamType | fn | sextortion | - | sextortion | **asr**: ASR lost/changed: ब्लॅकमेल |

### 18. hi-02 (story) - fails 100% of 4 runs

- Reference: भैया जल्दी करो, मेरे पैसे चले गए... साढ़े तीन हज़ार रुपये, फोनपे से गए हैं, अभी अभी हुआ
- Transcript (`hi-02__EmmaDev4__r0__hi`): भाईया जल्दी करो मेरे पैसे चले गए सारे तीन हजार रुपे फोन पे से गए है अभी अभी हुआ

| Field | Outcome | Expected | Got (ASR) | Got (reference) | Diagnosis |
|---|---|---|---|---|---|
| amount | wrong | 3500 | 3000 | 3500 | **asr**: value not in the transcript |

### 19. en-12 (story) - fails 100% of 4 runs

- Reference: Rs. 2,50,000 debited from my Bank of Baroda account this morning at 9:30
- Transcript (`en-12__WilliamDev4__r0__en`): RS2 50 000 debited from my Bank of Baroda account this morning at 9.30.

| Field | Outcome | Expected | Got (ASR) | Got (reference) | Diagnosis |
|---|---|---|---|---|---|
| amount | wrong | 250000 | 50 | 250000 | **asr**: value not in the transcript |

### 20. bn-06 (story) - fails 100% of 4 runs

- Reference: টেলিগ্রামে পার্ট টাইম জবের টাস্ক দিয়েছিল, তারপর ইনভেস্ট করতে বলল, আমি সাতচল্লিশ হাজার টাকা দিয়ে দিয়েছি, কোটাক ব্যাংক থেকে
- Transcript (`bn-06__EmmaDev4__r0__bn`): Telegram-e part-time job-e task-e দিয়েছিলো, তারপর invest করতে বল্লো, আমি সাথ চলিশ হাজার টাকা দিয়ে দিয়েছি, কোটাক বেঙ্ক থেকে.

| Field | Outcome | Expected | Got (ASR) | Got (reference) | Diagnosis |
|---|---|---|---|---|---|
| amount | fn | 47000 | - | 47000 | **asr**: value not in the transcript |

### 21. te-04 (story) - fails 100% of 4 runs

- Reference: ఒకతను పొరపాటున డబ్బులు పంపించానని, తిరిగి పంపమని అడిగాడు, నేను గూగుల్ పే ద్వారా పన్నెండు వేల ఐదు వందల రూపాయలు పంపాను, రెండు గంటల క్రితం
- Transcript (`te-04__WilliamDev4__r0__te`): 1. ఉకతను పురపాటున డబ్బలు పంపించానని తిరిగ పంపమని అడిగాడు. నేను గూగుల్ పేద్వారా 12,500 రూపాయలు పంపాను 2 గంటల కృతమ్.

| Field | Outcome | Expected | Got (ASR) | Got (reference) | Diagnosis |
|---|---|---|---|---|---|
| time | wrong | today 10:00 (120 min ago) | -1d 14:00 (1320 min ago) | today 10:00 (120 min ago) | **asr**: ASR lost/changed: క్రితం |

### 22. te-10 (story) - fails 100% of 4 runs

- Reference: UPI ID rahul dot kyc at ybl కి ఎనిమిది వేల రూపాయలు పంపాను, ఇరవై నిమిషాల క్రితం
- Transcript (`te-10__EmmaDev4__r0__te`): UPI ID rahul.kyc at ybl.com.in 20 నిమిషాలక్రితమ్

| Field | Outcome | Expected | Got (ASR) | Got (reference) | Diagnosis |
|---|---|---|---|---|---|
| amount | fn | 8000 | - | 8000 | **asr**: value not in the transcript |

### 23. mr-06 (story) - fails 100% of 4 runs

- Reference: टेलिग्रामवर पार्ट टाइम जॉबचे टास्क दिले, मग गुंतवणूक करायला सांगितली, मी सत्तेचाळीस हजार रुपये भरले, कोटक बँकेतून
- Transcript (`mr-06__EmmaDev4__r0__mr`): तेली ग्राम वर पार्ट टाइम जॉप चे टास्क दिले, मग गुन्तवनू करायला सांगितली, मी 27,000 रुपे भरले, कोटक बंके तून।

| Field | Outcome | Expected | Got (ASR) | Got (reference) | Diagnosis |
|---|---|---|---|---|---|
| amount | wrong | 47000 | 27000 | 47000 | **asr**: value not in the transcript |

### 24. mr-16 (story) - fails 100% of 4 runs

- Reference: माझ्या account मधून 20,000 rupees debit झाले, ICICI bank, एक तासापूर्वी customer care ला फोन केला होता
- Transcript (`mr-16__WilliamDev4__r0__mr`): माज्य अकाउंट मधून 20,000 रुपीज देबिजाले, ICICI बैंक, एक तासा पूर्वी कस्ट्मा केला फोन केला होता.

| Field | Outcome | Expected | Got (ASR) | Got (reference) | Diagnosis |
|---|---|---|---|---|---|
| scamType | fn | fake_customer_care | - | fake_customer_care | **asr**: ASR lost/changed: customer care |

### 25. te-08 (story) - fails 75% of 4 runs

- Reference: ఒక వీడియో కాల్ వచ్చింది, రికార్డ్ చేసి ఇప్పుడు బ్లాక్‌మెయిల్ చేస్తున్నారు, పేటీఎం ద్వారా పదిహేను వేల రూపాయలు ఇచ్చేశాను
- Transcript (`te-08__WilliamDev4__r0__te`): 1 విడియో కాల్ వచ్చింది. రికార్ట్ చేసి ఇపుడు బ్లాక్మేల్ చేస్తునారు. పేటియం ద్వారా పదిహను వేల రూపాయలు ఇచ్చేసాను.

| Field | Outcome | Expected | Got (ASR) | Got (reference) | Diagnosis |
|---|---|---|---|---|---|
| amount | fn | 15000 | - | 15000 | **asr**: value not in the transcript |
| scamType | fn | sextortion | - | sextortion | **asr**: ASR lost/changed: బ్లాక్‌మెయిల్ |

### 26. hi-08 (story) - fails 75% of 4 runs

- Reference: एक लड़की का वीडियो कॉल आया, रिकॉर्ड करके ब्लैकमेल कर रहे हैं, अब तक पंद्रह हज़ार रुपये दे चुका हूँ पेटीएम से
- Transcript (`hi-08__WilliamDev4__r0__hi`): एक लड़की का वीडियो कॉल आया, रिकॉर्ड करके ब्लैकमेल कर रहे हैं. अब तक 15,000 रुपे दे चुका हूं पेटीम से.

| Field | Outcome | Expected | Got (ASR) | Got (reference) | Diagnosis |
|---|---|---|---|---|---|
| paymentApp | fn | Paytm | - | Paytm | **extractor_form**: near-spelling variant of: पेटीएम |

### 27. bn-12 (story) - fails 75% of 4 runs

- Reference: আড়াই হাজার টাকা কেটেছে, আধ ঘণ্টা আগে, কানাড়া ব্যাংক
- Transcript (`bn-12__WilliamDev4__r0__bn`): 25,000 টাকা কেটেছে আদ ঘন্টা আগে কানাডা বেংক

| Field | Outcome | Expected | Got (ASR) | Got (reference) | Diagnosis |
|---|---|---|---|---|---|
| amount | wrong | 2500 | 25000 | 2500 | **asr**: value not in the transcript |

### 28. ta-02 (story) - fails 75% of 4 runs

- Reference: அண்ணா சீக்கிரம், என் அக்கவுண்ட்ல இருந்து ஐயாயிரம் ரூபாய் போச்சு, போன்பே மூலமா, இப்பதான் நடந்தது
- Transcript (`ta-02__EmmaDev4__r0__ta`): அண்ணா சீக்கிரம் என் அக்கவுண்ல இருந்து ஐயாயிரம் ரூபாய் போச்சு போன்பே மூலமா இப்பதா நடந்தது.

| Field | Outcome | Expected | Got (ASR) | Got (reference) | Diagnosis |
|---|---|---|---|---|---|
| time | fn | today 12:00 (0 min ago) | - | today 12:00 (0 min ago) | **asr**: ASR lost/changed: இப்பதான் |

### 29. ta-12 (story) - fails 75% of 4 runs

- Reference: இரண்டாயிரத்து ஐநூறு ரூபாய் கட் ஆயிடுச்சு, அரை மணி நேரத்துக்கு முன்னாடி, இந்தியன் வங்கி
- Transcript (`ta-12__WilliamDev4__r0__ta`): இரண்டாயிரத்து ஐனூரு ரூபாய் கட் ஆயிடிச்சு அறை மணி நேரத்துக்கு முன்னாடி இந்தியன் வங்கி.

| Field | Outcome | Expected | Got (ASR) | Got (reference) | Diagnosis |
|---|---|---|---|---|---|
| amount | fn | 2500 | - | 2500 | **asr**: value not in the transcript |

### 30. kn-08 (story) - fails 50% of 4 runs

- Reference: ಒಂದು ವೀಡಿಯೊ ಕಾಲ್ ಬಂತು, ರೆಕಾರ್ಡ್ ಮಾಡಿ ಈಗ ಬ್ಲ್ಯಾಕ್‌ಮೇಲ್ ಮಾಡುತ್ತಿದ್ದಾರೆ, ಪೇಟಿಎಂ ಮೂಲಕ ಹದಿನೈದು ಸಾವಿರ ರೂಪಾಯಿ ಕೊಟ್ಟಿದ್ದೇನೆ
- Transcript (`kn-08__BrianDev4__r0__kn`): ಒಂದು ವಿಡಿಯೋ ಕಾಲ್ ಬಂತು ರೆಕಾರ್ ಮಾಡಿ ಇಗ ಬ್ಲಾಕ್ಮೇಲ್ ಮಾಡುತ್ತಿದ್ದಾರೆ. ಪೇಟಿಯನ್ ಮೂಲಕ ಹದಿನೆಯದು ಸಾವಿರ ರೂಪಾಯಿ ಕೊಟ್ಟಿದ್ದೇನೆ.

| Field | Outcome | Expected | Got (ASR) | Got (reference) | Diagnosis |
|---|---|---|---|---|---|
| amount | fn | 15000 | - | 15000 | **asr**: value not in the transcript |
| paymentApp | fn | Paytm | - | Paytm | **asr**: ASR lost/changed: ಪೇಟಿಎಂ |

### 31. hi-04 (story) - fails 50% of 4 runs

- Reference: उम्म... मतलब, एक आदमी ने बोला गलती से पैसे भेज दिए, वापस भेजो, तो मैंने गूगल पे से बारह हज़ार पाँच सौ रुपये भेज दिए, ये दो घंटे पहले की बात है
- Transcript (`hi-04__AvaDev4__r0__hi`): अं, मतलब, एक आदमी ने बोला गलती से पैसे धेज दिये, वापस भेजो, तो मैंने Google Pay से 12,500 रुपे भेज दिये, ये दो गंटे परले की बात है.

| Field | Outcome | Expected | Got (ASR) | Got (reference) | Diagnosis |
|---|---|---|---|---|---|
| time | fn | today 10:00 (120 min ago) | - | today 10:00 (120 min ago) | **asr**: ASR lost/changed: घंटे पहले |

### 32. ta-06 (story) - fails 50% of 4 runs

- Reference: டெலிகிராம்ல பார்ட் டைம் ஜாப் டாஸ்க் கொடுத்தாங்க, அப்புறம் இன்வெஸ்ட் பண்ண சொன்னாங்க, நான் நாற்பத்தேழாயிரம் ரூபாய் போட்டுட்டேன், கோட்டக் பேங்க்ல இருந்து
- Transcript (`ta-06__HyunsuDev4__r0__ta`): டிலிக்ராம்ல பார்ட் டையம் ஜாப்டாஸ் கொடுத்தாங்க, அப்புறம் இன்வெஸ் சொன்னாங்க, நான் 47,000 ரூபாய் போட்டுட்டேன் கோட்டப் பேங்கில இருந்து.

| Field | Outcome | Expected | Got (ASR) | Got (reference) | Diagnosis |
|---|---|---|---|---|---|
| scamType | fn | investment_task | - | investment_task | **asr**: ASR lost/changed: இன்வெஸ்ட் |

### 33. mr-04 (story) - fails 50% of 4 runs

- Reference: एकाने सांगितलं चुकून पैसे पाठवले, परत पाठवा, मी गूगल पे वरून बारा हजार पाचशे रुपये पाठवले, दोन तासांपूर्वी
- Transcript (`mr-04__WilliamDev4__r0__mr`): एकाने सांगितलन चुकून पैसे पाठले, परत पाठवा, मी गूगल पे वरून 12,056 रुपे पाठले, दोन तासाम पूर्वी.

| Field | Outcome | Expected | Got (ASR) | Got (reference) | Diagnosis |
|---|---|---|---|---|---|
| amount | wrong | 12500 | 12056 | 12500 | **asr**: value not in the transcript |

### 34. mr-12 (story) - fails 50% of 4 runs

- Reference: अडीच हजार रुपये कापले, अर्ध्या तासापूर्वी, कॅनरा बँक
- Transcript (`mr-12__WilliamDev4__r0__mr`): अडी छजार रुपे कापले अर्ध्या तासा पूर्वी क्नरा बंक

| Field | Outcome | Expected | Got (ASR) | Got (reference) | Diagnosis |
|---|---|---|---|---|---|
| amount | fn | 2500 | - | 2500 | **asr**: value not in the transcript |

### 35. kn-04 (story) - fails 50% of 4 runs

- Reference: ಒಬ್ಬರು ತಪ್ಪಾಗಿ ಹಣ ಕಳುಹಿಸಿದ್ದೇನೆ, ವಾಪಸ್ ಕಳುಹಿಸಿ ಎಂದರು, ನಾನು ಗೂಗಲ್ ಪೇ ಮೂಲಕ ಹನ್ನೆರಡು ಸಾವಿರದ ಐನೂರು ರೂಪಾಯಿ ಕಳುಹಿಸಿದೆ, ಎರಡು ಗಂಟೆಗಳ ಹಿಂದೆ
- Transcript (`kn-04__AvaDev4__r0__kn`): ಒಬ್ಬರು ತಪ್ಪಾಗಿ ಹನಕಳುವಿಸಿದ್ದೇನೆ ವಾಪಸ್ ಕಳುವಿಸಿ ಎಂದರು ನಾನು Google Pay ಮೂಲಕ ಹನ್ನೇಡು ಸಾವರದ ಆಯ್ನೂರು ರುಪಾಯಿ ಕಳುವಿಸಿದೆ ಎರುಗಂಟೆಗಳ ಹಿಂದೆ.

| Field | Outcome | Expected | Got (ASR) | Got (reference) | Diagnosis |
|---|---|---|---|---|---|
| time | fn | today 10:00 (120 min ago) | - | today 10:00 (120 min ago) | **asr**: ASR lost/changed: ಎರಡು |

### 36. mr-14 (story) - fails 25% of 4 runs

- Reference: यूपीआय रेफरन्स नंबर 4 0 3 2 1 8 7 6 5 4 3 2, पाच हजार रुपये गेले
- Transcript (`mr-14__AvaDev4__r0__fast__mr`): UPI Reference No. 4032187654325000 गेले

| Field | Outcome | Expected | Got (ASR) | Got (reference) | Diagnosis |
|---|---|---|---|---|---|
| amount | fn | 5000 | - | 5000 | **asr**: value not in the transcript |
| utr | fn | 403218765432 | - | 403218765432 | **extractor_form**: value is in the transcript but not parsed |

### 37. hi-14 (story) - fails 25% of 4 runs

- Reference: आईसीआईसीआई बैंक के कस्टमर केयर का नंबर गूगल पे सर्च किया था, उसने बोला एक ऐप डालो, फिर मेरे अकाउंट से बीस हज़ार रुपये चले गए, लगभग एक घंटा पहले
- Transcript (`hi-14__BrianDev4__r0__fast__hi`): ICICI बैंक के कस्टमर के एर का नंबर गूगल पे सर्च किया था, उसने बोला एक एप डालो, फिर मेरे अकाउंट से 20,000 रुपे चले गए, लगभग एक घंटा पहले.

| Field | Outcome | Expected | Got (ASR) | Got (reference) | Diagnosis |
|---|---|---|---|---|---|
| scamType | fn | fake_customer_care | - | fake_customer_care | **asr**: ASR lost/changed: केयर |
