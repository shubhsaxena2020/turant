# Turant pipeline eval: dev7_hienmr_94

Generated 2026-11-30T15:18:22.073Z. Extractor: `..\prototype\src\lib\extract.ts`. 42 cases, 72 ASR transcripts scored.
Speech: edge-tts Indian neural voices (2 per language, 3 for en) -> 16 kHz mono -> optional synthetic noise -> local Whisper large-v3-turbo (int8, OpenVINO) with the language token forced -> `extractFields` / `interpret` / `parseCorrection`. Fixed clock: Sat Nov 21 2026 12:00:00 GMT+0530 (India Standard Time).

## Headline

| Input | Runs | Case fully correct % | Unambiguous-only % | Field P | Field R | Field F1 | WER % | CER % |
|---|---|---|---|---|---|---|---|---|
| Reference text (perfect ASR) | 42 | 85.7 | 85.7 | 100.0 | 95.9 | 97.9 | - | - |
| ASR clean, normal rate | 0 | - | - | - | - | - | - | - |
| ASR noise 15 dB | 0 | - | - | - | - | - | - | - |
| ASR noise 5 dB | 0 | - | - | - | - | - | - | - |
| ASR rate -15% / +15% | 0 | - | - | - | - | - | - | - |
| ASR all (forced language) | 72 | 54.2 | 54.2 | 93.0 | 84.5 | 88.6 | 76.2 | 82.7 |

**Ceiling for extract.ts work alone** (every `extractor` and `extractor_form` error below fixed, ASR unchanged): -% of clean runs and 65.3% of all runs fully correct. Per language (clean): hi -%, en -%, bn -%, ta -%, te -%, mr -%, kn -%. The rest needs ASR changes.

"Case fully correct": every expected field right and nothing spurious. Field P/R/F1 are micro-averaged over all fields (a wrong value counts as both a false positive and a false negative). WER/CER are against the native-script reference after light normalisation; Whisper's choice of digits vs number words and Latin vs native script inflates them, so read WER as relative, not absolute.

## Per field

| Field | Support | Ref P | Ref R | Ref F1 | ASR-clean P | ASR-clean R | ASR-clean F1 | ASR-all F1 |
|---|---|---|---|---|---|---|---|---|
| amount | 42 | 100.0 | 100.0 | 100.0 | - | - | - | 90.1 |
| time | 21 | 100.0 | 100.0 | 100.0 | - | - | - | 84.2 |
| scamType | 35 | 100.0 | 100.0 | 100.0 | - | - | - | 96.6 |
| bank | 21 | 100.0 | 100.0 | 100.0 | - | - | - | 97.1 |
| paymentApp | 14 | 100.0 | 100.0 | 100.0 | - | - | - | 88.4 |
| utr | 0 | - | - | - | - | - | - | - |
| suspectUpi | 7 | 100.0 | 14.3 | 25.0 | - | - | - | 0.0 |
| suspectPhone | 7 | 100.0 | 100.0 | 100.0 | - | - | - | 80.0 |
| suspectAccount | 0 | - | - | - | - | - | - | - |
| intent | 0 | - | - | - | - | - | - | - |
| **micro** | 147 | 100.0 | 95.9 | 97.9 | - | - | - | 88.6 |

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
| clean | 36 | 55.6 | 88.8 | 75.7 | 82.6 |
| fast null dB | 9 | 33.3 | 84.2 | 73.8 | 79.4 |
| phone8k null dB | 9 | 55.6 | 89.2 | 78.6 | 85.2 |
| pink10 10 dB | 9 | 44.4 | 87.3 | 78.3 | 82.2 |
| slow null dB | 9 | 77.8 | 92.1 | 76.2 | 84.9 |

| SNR (clean = all base clips) | Runs | Fully correct % | Field F1 | WER % |
|---|---|---|---|---|
| clean | 63 | 55.6 | 88.7 | 75.9 |
| 10 dB | 9 | 44.4 | 87.3 | 78.3 |

| Voice (clean, normal rate) | Runs | Fully correct % | Field F1 | WER % | CER % |
|---|---|---|---|---|---|

| Rate (clean) | Runs | Fully correct % | Field F1 | WER % |
|---|---|---|---|---|
| +0% | 36 | 55.6 | 88.8 | 75.7 |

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
| all forced-language runs | 44 | 36 (82%) | 0 (0%) | 8 (18%) | 8 |
| clean | 37 | 31 (84%) | 0 (0%) | 6 (16%) | 6 |
| 10 dB | 7 | 5 (71%) | 0 (0%) | 2 (29%) | 2 |

| Field | Errors | asr | extractor_form | extractor |
|---|---|---|---|---|
| suspectUpi | 12 | 4 | 0 | 8 |
| time | 9 | 9 | 0 | 0 |
| amount | 8 | 8 | 0 | 0 |
| paymentApp | 5 | 5 | 0 | 0 |
| suspectPhone | 4 | 4 | 0 | 0 |
| scamType | 4 | 4 | 0 | 0 |
| bank | 2 | 2 | 0 | 0 |

| Lang | Errors | asr | extractor_form | extractor |
|---|---|---|---|---|
| hi | 9 | 5 | 0 | 4 |
| en | 6 | 6 | 0 | 0 |
| mr | 29 | 25 | 0 | 4 |

## Biggest failure clusters (field x language x cause)

| # | Field | Lang | Cause | Outcome | Runs broken | Cases |
|---|---|---|---|---|---|---|
| 1 | amount | mr | asr | wrong | 5 | d7mr-02 d7mr-03 d7mr-05 |
| 2 | suspectUpi | hi | extractor | fn | 4 | d7hi-06 |
| 3 | scamType | mr | asr | fn | 4 | d7mr-02 |
| 4 | suspectUpi | mr | extractor | fn | 4 | d7mr-06 |
| 5 | time | mr | asr | wrong | 3 | d7mr-01 d7mr-05 |
| 6 | paymentApp | mr | asr | fn | 3 | d7mr-03 |
| 7 | time | mr | asr | fp | 3 | d7mr-04 |
| 8 | time | hi | asr | fp | 2 | d7hi-03 |
| 9 | suspectPhone | hi | asr | fn | 2 | d7hi-03 |
| 10 | suspectUpi | en | asr | fn | 2 | d7en-06 |
| 11 | suspectUpi | en | asr | wrong | 2 | d7en-06 |
| 12 | amount | mr | asr | fn | 2 | d7mr-02 |
| 13 | suspectPhone | mr | asr | fn | 2 | d7mr-03 |
| 14 | bank | mr | asr | fn | 2 | d7mr-05 |
| 15 | paymentApp | hi | asr | fn | 1 | d7hi-01 |
| 16 | paymentApp | en | asr | fn | 1 | d7en-03 |
| 17 | amount | en | asr | wrong | 1 | d7en-04 |
| 18 | time | mr | asr | fn | 1 | d7mr-02 |

## Worst 40 failures

Ranked by the share of a case's ASR runs (all voices, noise, rates) that are not fully correct, at most 6 per language. Transcript shown is one failing run (clean run first where possible).

### 1. d7mr-02 (story) - fails 100% of 4 runs

- Reference: पॅन कार्ड अपडेट केलं नाही तर खातं बंद होईल असा मेसेज आला, मी लिंक उघडली आणि तीन तासांपूर्वी माझ्या पंजाब नॅशनल बँक खात्यातून अठ्ठेचाळीस हजार रुपये गेले
- Transcript (`d7mr-02__AvaDev7__r0__mr`): Na card update kelaana hi tak khaatam band hui asam ise jaala. Mealing kugli aani tin taasampurvi maasya Punjab national bank khaate aata hoon atthais hazaar rupe gale.

| Field | Outcome | Expected | Got (ASR) | Got (reference) | Diagnosis |
|---|---|---|---|---|---|
| amount | wrong | 48000 | 28000 | 48000 | **asr**: value not in the transcript |
| scamType | fn | fake_kyc | - | fake_kyc | **asr**: ASR lost/changed: पॅन कार्ड |

### 2. d7hi-06 (story) - fails 100% of 4 runs, also fails on reference text

- Reference: बिजली का बिल भरने के लिए हेल्पलाइन नंबर पर कॉल किया, उन्होंने यूपीआई आईडी राहुल डॉट बिल ऐट वाई बी एल बताई, मैंने तीन हज़ार छह सौ रुपये भेज दिए
- Transcript (`d7hi-06__AvaDev7__r0__hi`): Bijli ka bill bharne ke lie helpline number par call kiya. Unhonne UPI ID raahul dot com bill at YBL batai. Mainne tin hazaar chhah sau rupe bhej die.

| Field | Outcome | Expected | Got (ASR) | Got (reference) | Diagnosis |
|---|---|---|---|---|---|
| suspectUpi | fn | rahul.bill@ybl | - | - | **extractor**: fails on the reference text too (fn); ASR also lost the value |

### 3. d7en-06 (story) - fails 100% of 4 runs

- Reference: To pay my electricity bill I called a helpline number, they gave me the UPI ID rahul dot bill at ybl, and I sent three thousand six hundred rupees
- Transcript (`d7en-06__AvaDev7__r0__en`): To pay my electricity bill I called the helpline number. They gave me the UPI ID, Rafale to bill at YBL and I sent 3600 rupees.

| Field | Outcome | Expected | Got (ASR) | Got (reference) | Diagnosis |
|---|---|---|---|---|---|
| suspectUpi | fn | rahul.bill@ybl | - | rahul.bill@ybl | **asr**: value not in the transcript |

### 4. d7mr-05 (story) - fails 100% of 4 runs

- Reference: आज सकाळी सव्वा नऊ वाजता एका डिलिव्हरीवाल्याने पार्सलसाठी ओटीपी मागितला, सांगताच माझ्या ॲक्सिस बँक खात्यातून नऊशे नव्व्याण्णव रुपये गेले
- Transcript (`d7mr-05__AvaDev7__r0__mr`): Aaj sarkaari sabba nau vaajata ek aad delivery vaale aane parcel saathi OTP maagitla, sangataat maajhya kis bank khaataatoon navshay navyaan roope gelen.

| Field | Outcome | Expected | Got (ASR) | Got (reference) | Diagnosis |
|---|---|---|---|---|---|
| bank | fn | Axis Bank | - | Axis Bank | **asr**: ASR lost/changed: ॲक्सिस |

### 5. d7mr-06 (story) - fails 100% of 4 runs, also fails on reference text

- Reference: विजेचं बिल भरायला हेल्पलाइन नंबरवर फोन केला, त्यांनी यूपीआय आयडी राहुल डॉट बिल ॲट वाय बी एल सांगितला, मी तीन हजार सहाशे रुपये पाठवले
- Transcript (`d7mr-06__AvaDev7__r0__mr`): Vigetion bill bhaaraayla helpline number par phone kerla, tyaani UPI ID raahul dot in bill at our YBL saangitla, mid tin hazaar sahaayten rupe paath vaale.

| Field | Outcome | Expected | Got (ASR) | Got (reference) | Diagnosis |
|---|---|---|---|---|---|
| suspectUpi | fn | rahul.bill@ybl | - | - | **extractor**: fails on the reference text too (fn); ASR also lost the value |

### 6. d7mr-03 (story) - fails 75% of 4 runs

- Reference: वीज कार्यालयातून बोलतो असं सांगून एकाने नऊ चार पाच सहा एक दोन तीन शून्य सात आठ वरून फोन केला, मी फोनपे वरून सात हजार दोनशे रुपये पाठवले
- Transcript (`d7mr-03__AvaDev7__r0__mr`): Beach kaaryaalay tun bol to asan saangoo ne kahaani nau chaar paanch saahab ek don't tin shoony saat aath varon phone kela. Nifone par varon saat hazaar don't share rupe paath vaale.

| Field | Outcome | Expected | Got (ASR) | Got (reference) | Diagnosis |
|---|---|---|---|---|---|
| paymentApp | fn | PhonePe | - | PhonePe | **asr**: ASR lost/changed: फोनपे |

### 7. d7mr-04 (story) - fails 75% of 4 runs

- Reference: टेलिग्रामच्या ट्रेडिंग ग्रुपमध्ये पैसे दुप्पट करण्याचं आश्वासन दिलं, मी माझ्या एचडीएफसी खात्यातून तीन लाख पंचाहत्तर हजार रुपये गुंतवले
- Transcript (`d7mr-04__AvaDev7__r0__mr`): Telegram achchha trading group madhy paise dupat karni aaj aashvaasan dilan. Me maajhya HDFC khaate aata un tin laakh panchaahattar hazaar rupe guntaable.

| Field | Outcome | Expected | Got (ASR) | Got (reference) | Diagnosis |
|---|---|---|---|---|---|
| time | fp | - | today 12:00 (0 min ago) | - | **asr**: spurious value from a mis-recognised transcript |

### 8. d7hi-03 (story) - fails 50% of 4 runs

- Reference: बिजली दफ़्तर का बताकर एक आदमी ने नौ चार पाँच छह एक दो तीन शून्य सात आठ से फ़ोन किया, मैंने फ़ोनपे से सात हज़ार दो सौ रुपये भेज दिए
- Transcript (`d7hi-03__HyunsuDev7__r0__hi`): Bijli daphtar ka bataakar ek aadmi ne nau chaar paanch, chhah ek do, tin shoony saat aaj se phone kiya, mainne phone par se saat hazaar do sau rupe bhej die.

| Field | Outcome | Expected | Got (ASR) | Got (reference) | Diagnosis |
|---|---|---|---|---|---|
| time | fp | - | today 12:00 (0 min ago) | - | **asr**: spurious value from a mis-recognised transcript |
| suspectPhone | fn | 9456123078 | - | 9456123078 | **asr**: value not in the transcript |

### 9. d7mr-01 (story) - fails 50% of 4 runs

- Reference: काल रात्री अकरा वाजता एका बाईने व्हिडिओ कॉल केला, रेकॉर्ड करून व्हायरल करण्याची धमकी दिली, मी गूगल पे वरून बारा हजार पाचशे रुपये दिले
- Transcript (`d7mr-01__HyunsuDev7__r0__mr`): Kaal raatri aakravaajta ek ab aayne video call kela record karoon bhaayal karniyaachi dhamki dilli mein Google par varun baarah hazaar paanch se rupe delay.

| Field | Outcome | Expected | Got (ASR) | Got (reference) | Diagnosis |
|---|---|---|---|---|---|
| time | wrong | -1d 23:00 (780 min ago) | -1d 12:00 (1440 min ago) | -1d 23:00 (780 min ago) | **asr**: ASR lost/changed: रात्री अकरा वाजता |

### 10. d7hi-01 (story) - fails 25% of 4 runs

- Reference: कल रात ग्यारह बजे एक औरत ने वीडियो कॉल किया, रिकॉर्ड करके वायरल करने की धमकी दी, मैंने गूगल पे से बारह हज़ार पाँच सौ रुपये दे दिए
- Transcript (`d7hi-01__HyunsuDev7__r0__hi`): Kal raat gyaarah baje ek aurat ne video call kiya, record karke viral karne ki dhamki di. Mainne Google par ise baarah hazaar paanch sau rupe de die.

| Field | Outcome | Expected | Got (ASR) | Got (reference) | Diagnosis |
|---|---|---|---|---|---|
| paymentApp | fn | Google Pay | - | Google Pay | **asr**: ASR lost/changed: गूगल पे |

### 11. d7en-03 (story) - fails 25% of 4 runs

- Reference: A man saying he was from the electricity office called me from nine four five six one two three zero seven eight, and I sent him seven thousand two hundred rupees on PhonePe
- Transcript (`d7en-03__AvaDev7__r0__phone8k__en`): A man saying he was from the electricity office called me from 945612 03:07 8 and I sent him 7200 rupees on phone.

| Field | Outcome | Expected | Got (ASR) | Got (reference) | Diagnosis |
|---|---|---|---|---|---|
| paymentApp | fn | PhonePe | - | PhonePe | **asr**: ASR lost/changed: PhonePe |

### 12. d7en-04 (story) - fails 25% of 4 runs

- Reference: A Telegram trading group promised to double my money, and I put three lakh seventy five thousand rupees into it from my HDFC account
- Transcript (`d7en-04__AvaDev7__r0__fast__en`): A Telegram trading group promised to double my money and I put 3 lakh 7500 rupees into it for my HDFC account.

| Field | Outcome | Expected | Got (ASR) | Got (reference) | Diagnosis |
|---|---|---|---|---|---|
| amount | wrong | 375000 | 307500 | 375000 | **asr**: value not in the transcript |
