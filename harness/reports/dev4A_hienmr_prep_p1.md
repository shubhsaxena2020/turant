# Turant pipeline eval: dev4A_hienmr_prep_p1

Generated 2026-11-29T01:43:33.012Z. Extractor: `..\prototype\src\lib\extract.ts`. 280 cases, 48 ASR transcripts scored.
Speech: edge-tts Indian neural voices (2 per language, 3 for en) -> 16 kHz mono -> optional synthetic noise -> local Whisper large-v3-turbo (int8, OpenVINO) with the language token forced -> `extractFields` / `interpret` / `parseCorrection`. Fixed clock: Sat Nov 21 2026 12:00:00 GMT+0530 (India Standard Time).

## Headline

| Input | Runs | Case fully correct % | Unambiguous-only % | Field P | Field R | Field F1 | WER % | CER % |
|---|---|---|---|---|---|---|---|---|
| Reference text (perfect ASR) | 280 | 100.0 | 100.0 | 100.0 | 100.0 | 100.0 | - | - |
| ASR clean, normal rate | 0 | - | - | - | - | - | - | - |
| ASR noise 15 dB | 0 | - | - | - | - | - | - | - |
| ASR noise 5 dB | 0 | - | - | - | - | - | - | - |
| ASR rate -15% / +15% | 0 | - | - | - | - | - | - | - |
| ASR all (forced language) | 48 | 45.8 | 45.8 | 90.2 | 74.3 | 81.5 | 121.8 | 102.0 |

**Ceiling for extract.ts work alone** (every `extractor` and `extractor_form` error below fixed, ASR unchanged): -% of clean runs and 45.8% of all runs fully correct. Per language (clean): hi -%, en -%, bn -%, ta -%, te -%, mr -%, kn -%. The rest needs ASR changes.

"Case fully correct": every expected field right and nothing spurious. Field P/R/F1 are micro-averaged over all fields (a wrong value counts as both a false positive and a false negative). WER/CER are against the native-script reference after light normalisation; Whisper's choice of digits vs number words and Latin vs native script inflates them, so read WER as relative, not absolute.

## Per field

| Field | Support | Ref P | Ref R | Ref F1 | ASR-clean P | ASR-clean R | ASR-clean F1 | ASR-all F1 |
|---|---|---|---|---|---|---|---|---|
| amount | 166 | 100.0 | 100.0 | 100.0 | - | - | - | 85.4 |
| time | 113 | 100.0 | 100.0 | 100.0 | - | - | - | 77.2 |
| scamType | 81 | 100.0 | 100.0 | 100.0 | - | - | - | 81.8 |
| bank | 97 | 100.0 | 100.0 | 100.0 | - | - | - | 88.9 |
| paymentApp | 29 | 100.0 | 100.0 | 100.0 | - | - | - | 96.3 |
| utr | 21 | 100.0 | 100.0 | 100.0 | - | - | - | 100.0 |
| suspectUpi | 16 | 100.0 | 100.0 | 100.0 | - | - | - | 0.0 |
| suspectPhone | 29 | 100.0 | 100.0 | 100.0 | - | - | - | 50.0 |
| suspectAccount | 7 | 100.0 | 100.0 | 100.0 | - | - | - | - |
| intent | 7 | 100.0 | 100.0 | 100.0 | - | - | - | - |
| **micro** | 566 | 100.0 | 100.0 | 100.0 | - | - | - | 81.5 |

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
| clean | 24 | 45.8 | 83.8 | 77.3 | 79.6 |
| fast null dB | 6 | 33.3 | 64.7 | 98.9 | 96.6 |
| phone8k null dB | 6 | 33.3 | 80.0 | 434.2 | 239.6 |
| pink10 10 dB | 6 | 33.3 | 71.4 | 83.1 | 76.6 |
| slow null dB | 6 | 83.3 | 97.3 | 74.3 | 86.3 |

| SNR (clean = all base clips) | Runs | Fully correct % | Field F1 | WER % |
|---|---|---|---|---|
| clean | 42 | 47.6 | 82.6 | 127.3 |
| 10 dB | 6 | 33.3 | 71.4 | 83.1 |

| Voice (clean, normal rate) | Runs | Fully correct % | Field F1 | WER % | CER % |
|---|---|---|---|---|---|

| Rate (clean) | Runs | Fully correct % | Field F1 | WER % |
|---|---|---|---|---|
| +0% | 24 | 45.8 | 83.8 | 77.3 |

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
| all forced-language runs | 38 | 37 (97%) | 1 (3%) | 0 (0%) | 0 |
| clean | 32 | 31 (97%) | 1 (3%) | 0 (0%) | 0 |
| 10 dB | 6 | 6 (100%) | 0 (0%) | 0 (0%) | 0 |

| Field | Errors | asr | extractor_form | extractor |
|---|---|---|---|---|
| time | 10 | 9 | 1 | 0 |
| amount | 9 | 9 | 0 | 0 |
| scamType | 8 | 8 | 0 | 0 |
| suspectUpi | 4 | 4 | 0 | 0 |
| bank | 4 | 4 | 0 | 0 |
| suspectPhone | 2 | 2 | 0 | 0 |
| paymentApp | 1 | 1 | 0 | 0 |

| Lang | Errors | asr | extractor_form | extractor |
|---|---|---|---|---|
| hi | 5 | 5 | 0 | 0 |
| en | 13 | 12 | 1 | 0 |
| mr | 20 | 20 | 0 | 0 |

## Biggest failure clusters (field x language x cause)

| # | Field | Lang | Cause | Outcome | Runs broken | Cases |
|---|---|---|---|---|---|---|
| 1 | time | mr | asr | fn | 6 | mr-02 mr-04 mr-12 mr-16 |
| 2 | scamType | mr | asr | fn | 6 | mr-04 mr-08 mr-16 |
| 3 | amount | en | asr | fn | 4 | en-04 en-16 |
| 4 | suspectUpi | hi | asr | wrong | 2 | hi-10 |
| 5 | suspectPhone | hi | asr | wrong | 2 | hi-16 |
| 6 | scamType | en | asr | fn | 2 | en-02 |
| 7 | bank | en | asr | fn | 2 | en-02 en-12 |
| 8 | amount | en | asr | wrong | 2 | en-12 |
| 9 | time | en | asr | wrong | 2 | en-16 |
| 10 | amount | mr | asr | fn | 2 | mr-06 |
| 11 | suspectUpi | mr | asr | wrong | 2 | mr-10 |
| 12 | bank | hi | asr | fn | 1 | hi-14 |
| 13 | time | en | extractor_form | fn | 1 | en-04 |
| 14 | amount | mr | asr | wrong | 1 | mr-04 |
| 15 | paymentApp | mr | asr | fn | 1 | mr-08 |
| 16 | time | mr | asr | wrong | 1 | mr-12 |
| 17 | bank | mr | asr | fn | 1 | mr-12 |

## Worst 40 failures

Ranked by the share of a case's ASR runs (all voices, noise, rates) that are not fully correct, at most 6 per language. Transcript shown is one failing run (clean run first where possible).

### 1. mr-04 (story) - fails 100% of 2 runs

- Reference: एकाने सांगितलं चुकून पैसे पाठवले, परत पाठवा, मी गूगल पे वरून बारा हजार पाचशे रुपये पाठवले, दोन तासांपूर्वी
- Transcript (`mr-04__WilliamDev4__r0__mr`): Ikhaani sangitlan chukun paise paath vaale, parat paath vaale, migoogal par varun baarah hazaar paanch sau rupe paath vaale, don't ask aampur v.

| Field | Outcome | Expected | Got (ASR) | Got (reference) | Diagnosis |
|---|---|---|---|---|---|
| time | fn | today 10:00 (120 min ago) | - | today 10:00 (120 min ago) | **asr**: ASR lost/changed: दोन तासांपूर्वी |
| scamType | fn | wrong_transfer | - | wrong_transfer | **asr**: ASR lost/changed: चुकून |

### 2. en-16 (story) - fails 100% of 2 runs

- Reference: Aaj subah 10 baje ek message aaya, QR scan karne ko bola, scan kiya aur dhai hazaar rupaye chale gaye
- Transcript (`en-16__WilliamDev4__r0__en`): A age subah 10 bage ek message aaya. QR scan kaan kaayabola scan khir aur die hazaar reply chale gae.

| Field | Outcome | Expected | Got (ASR) | Got (reference) | Diagnosis |
|---|---|---|---|---|---|
| amount | fn | 2500 | - | 2500 | **asr**: value not in the transcript |
| time | wrong | today 10:00 (120 min ago) | today 09:00 (180 min ago) | today 10:00 (120 min ago) | **asr**: ASR lost/changed: baje |

### 3. mr-16 (story) - fails 100% of 2 runs

- Reference: माझ्या account मधून 20,000 rupees debit झाले, ICICI bank, एक तासापूर्वी customer care ला फोन केला होता
- Transcript (`mr-16__WilliamDev4__r0__mr`): Majha account madhundh bis hazaar rupees debit jaale, ICICI Bank ektaasa poorvi customer kela phone kela hota.

| Field | Outcome | Expected | Got (ASR) | Got (reference) | Diagnosis |
|---|---|---|---|---|---|
| time | fn | today 11:00 (60 min ago) | - | today 11:00 (60 min ago) | **asr**: ASR lost/changed: तासापूर्वी |
| scamType | fn | fake_customer_care | - | fake_customer_care | **asr**: ASR lost/changed: care |

### 4. en-02 (story) - fails 100% of 2 runs

- Reference: Mere account se paanch hazaar rupaye kat gaye, das minute pehle ek aadmi ne bola KYC update karo, SBI ka account hai
- Transcript (`en-02__EmmaDev4__r0__en`): Mera count se paanch hazaar rupe ka gai. Das minute pahle ek aadmi ne bola ka aapsi loan se update karo. SBI ka count high.

| Field | Outcome | Expected | Got (ASR) | Got (reference) | Diagnosis |
|---|---|---|---|---|---|
| scamType | fn | fake_kyc | - | fake_kyc | **asr**: ASR lost/changed: KYC |

### 5. en-04 (story) - fails 100% of 2 runs

- Reference: Bhaiya paanch... nahi nahi chhe hazaar rupaye gaye hai, PhonePe se, abhi abhi
- Transcript (`en-04__WilliamDev4__r0__en`): Bayaapank na hi na hi chauhaasha se hazaar rupe gai high, PhonePe se, abhi abhi.

| Field | Outcome | Expected | Got (ASR) | Got (reference) | Diagnosis |
|---|---|---|---|---|---|
| amount | fn | 6000 | - | 6000 | **asr**: value not in the transcript |

### 6. en-12 (story) - fails 100% of 2 runs

- Reference: Rs. 2,50,000 debited from my Bank of Baroda account this morning at 9:30
- Transcript (`en-12__WilliamDev4__r0__en`): RS 02:50 000 debated from my Bank of Baroda account this morning at 09:30.

| Field | Outcome | Expected | Got (ASR) | Got (reference) | Diagnosis |
|---|---|---|---|---|---|
| amount | wrong | 250000 | 250 | 250000 | **asr**: value not in the transcript |

### 7. mr-08 (story) - fails 100% of 2 runs

- Reference: एक व्हिडिओ कॉल आला, रेकॉर्ड करून आता ब्लॅकमेल करत आहेत, पेटीएमवरून पंधरा हजार रुपये दिले
- Transcript (`mr-08__WilliamDev4__r0__mr`): Ek video call aala record karoon aata balki mail karta hai. PTM varoorn pandrah hazaar rupe dile.

| Field | Outcome | Expected | Got (ASR) | Got (reference) | Diagnosis |
|---|---|---|---|---|---|
| scamType | fn | sextortion | - | sextortion | **asr**: ASR lost/changed: ब्लॅकमेल |
| paymentApp | fn | Paytm | - | Paytm | **asr**: ASR lost/changed: पेटीएमवरून |

### 8. mr-12 (story) - fails 100% of 2 runs

- Reference: अडीच हजार रुपये कापले, अर्ध्या तासापूर्वी, कॅनरा बँक
- Transcript (`mr-12__WilliamDev4__r0__mr`): Adhik hazaar rupe ka play, ardhyaataasaapurvi, knaara bank.

| Field | Outcome | Expected | Got (ASR) | Got (reference) | Diagnosis |
|---|---|---|---|---|---|
| time | fn | today 11:30 (30 min ago) | - | today 11:30 (30 min ago) | **asr**: ASR lost/changed: अर्ध्या तासापूर्वी, |

### 9. hi-10 (story) - fails 100% of 2 runs

- Reference: मैंने यूपीआई आईडी rahul dot kyc at ybl पर आठ हज़ार रुपये भेजे, बीस मिनट पहले
- Transcript (`hi-10__EmmaDev4__r0__hi`): Mainne UPI ID raahul dot KYC at YBL par aath hazaar rupe bhejen bis minute pahle.

| Field | Outcome | Expected | Got (ASR) | Got (reference) | Diagnosis |
|---|---|---|---|---|---|
| suspectUpi | wrong | rahul.kyc@ybl | raahul.kyc@ybl | rahul.kyc@ybl | **asr**: value not in the transcript |

### 10. hi-16 (story) - fails 100% of 2 runs

- Reference: उसका नंबर था नौ नौ आठ आठ सात सात छह छह पाँच पाँच
- Transcript (`hi-16__WilliamDev4__r0__hi`): Uska number tha nau nau aath aath saat saat chaar chaar paanch paanch.

| Field | Outcome | Expected | Got (ASR) | Got (reference) | Diagnosis |
|---|---|---|---|---|---|
| suspectPhone | wrong | 9988776655 | 9988774455 | 9988776655 | **asr**: value not in the transcript |

### 11. mr-06 (story) - fails 100% of 2 runs

- Reference: टेलिग्रामवर पार्ट टाइम जॉबचे टास्क दिले, मग गुंतवणूक करायला सांगितली, मी सत्तेचाळीस हजार रुपये भरले, कोटक बँकेतून
- Transcript (`mr-06__EmmaDev4__r0__mr`): Telegram par paar time job se task delay, makgun tabnoo karaayla sangitli, mishraty chhai hazaar rupe bhar le, kotak bankar toon.

| Field | Outcome | Expected | Got (ASR) | Got (reference) | Diagnosis |
|---|---|---|---|---|---|
| amount | fn | 47000 | - | 47000 | **asr**: value not in the transcript |

### 12. mr-10 (story) - fails 100% of 2 runs

- Reference: UPI ID rahul dot kyc at ybl वर आठ हजार रुपये पाठवले, वीस मिनिटांपूर्वी
- Transcript (`mr-10__EmmaDev4__r0__mr`): UPI ID raahul dot KYC at YBL var aath hazaar rupe paath vaale, bis minute aampurvin.

| Field | Outcome | Expected | Got (ASR) | Got (reference) | Diagnosis |
|---|---|---|---|---|---|
| suspectUpi | wrong | rahul.kyc@ybl | raahul.kyc@ybl | rahul.kyc@ybl | **asr**: value not in the transcript |

### 13. hi-14 (story) - fails 50% of 2 runs

- Reference: आईसीआईसीआई बैंक के कस्टमर केयर का नंबर गूगल पे सर्च किया था, उसने बोला एक ऐप डालो, फिर मेरे अकाउंट से बीस हज़ार रुपये चले गए, लगभग एक घंटा पहले
- Transcript (`hi-14__EmmaDev4__r0__hi`): ICI bank ke customer care ka number Google par search kiya tha. Usne bola ek app daalo phir mere account se bis hazaar rupe chale gae. Lagabhag ek ghanta pahle.

| Field | Outcome | Expected | Got (ASR) | Got (reference) | Diagnosis |
|---|---|---|---|---|---|
| bank | fn | ICICI Bank | - | ICICI Bank | **asr**: ASR lost/changed: आईसीआईसीआई |
