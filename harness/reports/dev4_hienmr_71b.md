# Turant pipeline eval: dev4_hienmr_71b

Generated 2026-11-29T01:59:39.304Z. Extractor: `..\prototype\src\lib\extract.ts`. 280 cases, 96 ASR transcripts scored.
Speech: edge-tts Indian neural voices (2 per language, 3 for en) -> 16 kHz mono -> optional synthetic noise -> local Whisper large-v3-turbo (int8, OpenVINO) with the language token forced -> `extractFields` / `interpret` / `parseCorrection`. Fixed clock: Sat Nov 21 2026 12:00:00 GMT+0530 (India Standard Time).

## Headline

| Input | Runs | Case fully correct % | Unambiguous-only % | Field P | Field R | Field F1 | WER % | CER % |
|---|---|---|---|---|---|---|---|---|
| Reference text (perfect ASR) | 280 | 100.0 | 100.0 | 100.0 | 100.0 | 100.0 | - | - |
| ASR clean, normal rate | 0 | - | - | - | - | - | - | - |
| ASR noise 15 dB | 0 | - | - | - | - | - | - | - |
| ASR noise 5 dB | 0 | - | - | - | - | - | - | - |
| ASR rate -15% / +15% | 0 | - | - | - | - | - | - | - |
| ASR all (forced language) | 96 | 41.7 | 41.7 | 90.7 | 72.3 | 80.5 | 125.2 | 107.3 |

**Ceiling for extract.ts work alone** (every `extractor` and `extractor_form` error below fixed, ASR unchanged): -% of clean runs and 41.7% of all runs fully correct. Per language (clean): hi -%, en -%, bn -%, ta -%, te -%, mr -%, kn -%. The rest needs ASR changes.

"Case fully correct": every expected field right and nothing spurious. Field P/R/F1 are micro-averaged over all fields (a wrong value counts as both a false positive and a false negative). WER/CER are against the native-script reference after light normalisation; Whisper's choice of digits vs number words and Latin vs native script inflates them, so read WER as relative, not absolute.

## Per field

| Field | Support | Ref P | Ref R | Ref F1 | ASR-clean P | ASR-clean R | ASR-clean F1 | ASR-all F1 |
|---|---|---|---|---|---|---|---|---|
| amount | 166 | 100.0 | 100.0 | 100.0 | - | - | - | 83.6 |
| time | 113 | 100.0 | 100.0 | 100.0 | - | - | - | 77.5 |
| scamType | 81 | 100.0 | 100.0 | 100.0 | - | - | - | 81.8 |
| bank | 97 | 100.0 | 100.0 | 100.0 | - | - | - | 88.9 |
| paymentApp | 29 | 100.0 | 100.0 | 100.0 | - | - | - | 88.0 |
| utr | 21 | 100.0 | 100.0 | 100.0 | - | - | - | 100.0 |
| suspectUpi | 16 | 100.0 | 100.0 | 100.0 | - | - | - | 0.0 |
| suspectPhone | 29 | 100.0 | 100.0 | 100.0 | - | - | - | 57.1 |
| suspectAccount | 7 | 100.0 | 100.0 | 100.0 | - | - | - | - |
| intent | 7 | 100.0 | 100.0 | 100.0 | - | - | - | - |
| **micro** | 566 | 100.0 | 100.0 | 100.0 | - | - | - | 80.5 |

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
| clean | 48 | 47.9 | 83.0 | 120.6 | 101.1 |
| fast null dB | 12 | 25.0 | 65.5 | 121.2 | 139.5 |
| phone8k null dB | 12 | 50.0 | 87.3 | 229.0 | 153.0 |
| pink10 10 dB | 12 | 16.7 | 66.7 | 90.6 | 86.8 |
| slow null dB | 12 | 50.0 | 87.7 | 69.9 | 74.7 |

| SNR (clean = all base clips) | Runs | Fully correct % | Field F1 | WER % |
|---|---|---|---|---|
| clean | 84 | 45.2 | 82.2 | 129.6 |
| 10 dB | 12 | 16.7 | 66.7 | 90.6 |

| Voice (clean, normal rate) | Runs | Fully correct % | Field F1 | WER % | CER % |
|---|---|---|---|---|---|

| Rate (clean) | Runs | Fully correct % | Field F1 | WER % |
|---|---|---|---|---|
| +0% | 48 | 47.9 | 83.0 | 120.6 |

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
| all forced-language runs | 82 | 80 (98%) | 2 (2%) | 0 (0%) | 0 |
| clean | 66 | 64 (97%) | 2 (3%) | 0 (0%) | 0 |
| 10 dB | 16 | 16 (100%) | 0 (0%) | 0 (0%) | 0 |

| Field | Errors | asr | extractor_form | extractor |
|---|---|---|---|---|
| time | 21 | 19 | 2 | 0 |
| amount | 19 | 19 | 0 | 0 |
| scamType | 16 | 16 | 0 | 0 |
| suspectUpi | 8 | 8 | 0 | 0 |
| bank | 8 | 8 | 0 | 0 |
| paymentApp | 6 | 6 | 0 | 0 |
| suspectPhone | 4 | 4 | 0 | 0 |

| Lang | Errors | asr | extractor_form | extractor |
|---|---|---|---|---|
| hi | 13 | 13 | 0 | 0 |
| en | 26 | 24 | 2 | 0 |
| mr | 43 | 43 | 0 | 0 |

## Biggest failure clusters (field x language x cause)

| # | Field | Lang | Cause | Outcome | Runs broken | Cases |
|---|---|---|---|---|---|---|
| 1 | time | mr | asr | fn | 12 | mr-02 mr-04 mr-12 mr-16 |
| 2 | scamType | mr | asr | fn | 12 | mr-04 mr-08 mr-16 |
| 3 | amount | en | asr | fn | 6 | en-04 en-16 |
| 4 | amount | mr | asr | fn | 5 | mr-04 mr-06 |
| 5 | suspectUpi | hi | asr | wrong | 4 | hi-10 |
| 6 | bank | hi | asr | fn | 4 | hi-12 hi-14 |
| 7 | scamType | en | asr | fn | 4 | en-02 |
| 8 | amount | en | asr | wrong | 4 | en-12 |
| 9 | amount | mr | asr | wrong | 4 | mr-02 mr-04 |
| 10 | paymentApp | mr | asr | fn | 4 | mr-04 mr-08 |
| 11 | suspectUpi | mr | asr | wrong | 4 | mr-10 |
| 12 | bank | en | asr | fn | 3 | en-02 en-12 |
| 13 | time | en | asr | wrong | 3 | en-16 |
| 14 | time | hi | asr | fn | 2 | hi-04 |
| 15 | suspectPhone | hi | asr | wrong | 2 | hi-16 |
| 16 | time | en | extractor_form | fn | 2 | en-04 |
| 17 | paymentApp | en | asr | fn | 2 | en-04 |
| 18 | suspectPhone | hi | asr | fn | 1 | hi-16 |
| 19 | suspectPhone | en | asr | fn | 1 | en-06 |
| 20 | time | en | asr | fn | 1 | en-16 |
| 21 | time | mr | asr | wrong | 1 | mr-12 |
| 22 | bank | mr | asr | fn | 1 | mr-12 |

## Worst 40 failures

Ranked by the share of a case's ASR runs (all voices, noise, rates) that are not fully correct, at most 6 per language. Transcript shown is one failing run (clean run first where possible).

### 1. mr-04 (story) - fails 100% of 4 runs

- Reference: एकाने सांगितलं चुकून पैसे पाठवले, परत पाठवा, मी गूगल पे वरून बारा हजार पाचशे रुपये पाठवले, दोन तासांपूर्वी
- Transcript (`mr-04__WilliamDev4__r0__mr`): Ekaani sangitlan chakun paise paath vaale, parat paath vaale, me Google par varun baarah hazaar paanch chhah rupe paath vaale, don't ask for me.

| Field | Outcome | Expected | Got (ASR) | Got (reference) | Diagnosis |
|---|---|---|---|---|---|
| amount | wrong | 12500 | 12005 | 12500 | **asr**: value not in the transcript |
| time | fn | today 10:00 (120 min ago) | - | today 10:00 (120 min ago) | **asr**: ASR lost/changed: दोन तासांपूर्वी |
| scamType | fn | wrong_transfer | - | wrong_transfer | **asr**: ASR lost/changed: चुकून |

### 2. en-16 (story) - fails 100% of 4 runs

- Reference: Aaj subah 10 baje ek message aaya, QR scan karne ko bola, scan kiya aur dhai hazaar rupaye chale gaye
- Transcript (`en-16__WilliamDev4__r0__en`): age subah 10 bage ek message aaya QR scan can't care bola scan clear aur die hazaar reply chale gae.

| Field | Outcome | Expected | Got (ASR) | Got (reference) | Diagnosis |
|---|---|---|---|---|---|
| amount | fn | 2500 | - | 2500 | **asr**: value not in the transcript |
| time | wrong | today 10:00 (120 min ago) | today 09:00 (180 min ago) | today 10:00 (120 min ago) | **asr**: ASR lost/changed: baje |

### 3. mr-16 (story) - fails 100% of 4 runs

- Reference: माझ्या account मधून 20,000 rupees debit झाले, ICICI bank, एक तासापूर्वी customer care ला फोन केला होता
- Transcript (`mr-16__WilliamDev4__r0__mr`): Maajha account madhool bis hazaar rupees divyaalay ICICI bank ektaasa poorvi customer kela phone kaila hota.

| Field | Outcome | Expected | Got (ASR) | Got (reference) | Diagnosis |
|---|---|---|---|---|---|
| time | fn | today 11:00 (60 min ago) | - | today 11:00 (60 min ago) | **asr**: ASR lost/changed: तासापूर्वी |
| scamType | fn | fake_customer_care | - | fake_customer_care | **asr**: ASR lost/changed: care |

### 4. mr-08 (story) - fails 100% of 4 runs

- Reference: एक व्हिडिओ कॉल आला, रेकॉर्ड करून आता ब्लॅकमेल करत आहेत, पेटीएमवरून पंधरा हजार रुपये दिले
- Transcript (`mr-08__WilliamDev4__r0__mr`): Ek video call aala record karoon aata balki mil karta hai. PTM varoorn pandrah hazaar rupe dile.

| Field | Outcome | Expected | Got (ASR) | Got (reference) | Diagnosis |
|---|---|---|---|---|---|
| scamType | fn | sextortion | - | sextortion | **asr**: ASR lost/changed: ब्लॅकमेल |
| paymentApp | fn | Paytm | - | Paytm | **asr**: ASR lost/changed: पेटीएमवरून |

### 5. en-02 (story) - fails 100% of 4 runs

- Reference: Mere account se paanch hazaar rupaye kat gaye, das minute pehle ek aadmi ne bola KYC update karo, SBI ka account hai
- Transcript (`en-02__EmmaDev4__r0__en`): Mir account se paanch hazaar rupe ka gai. Das minute pahle ek aadmi ne bola ka ka ka ka ka ka ka ka ka ka ka ka ka ka ka ka ka ka ka ka ka ka ka ka ka ka ka ka ka ka ka ka ka ka ka ka ka ka ka ka ka ka ka ka ka ka ka ka ka ka ka ka ka ka ka ka ka ka ka ka ka ka ka ka ka ka ka ka ka ka ka ka ka ka ka ka ka ka ka ka ka ka ka ka ka ka ka ka ka ka ka ka ka ka ka ka ka ka ka ka ka ka ka ka ka ka ka ka ka ka ka ka ka ka ka ka ka ka ka ka ka ka ka ka ka ka ka ka ka ka ka ka ka ka ka ka ka ka ka ka ka ka ka ka ka ka ka ka ka ka ka ka ka ka ka ka ka ka ka ka ka ka ka ka ka ka ka ka ka ka ka ka ka ka ka ka ka ka ka ka ka ka ka ka ka ka ka ka ka ka ka ka ka ka ka ka ka ka ka ka ka ka ka ka ka ka ka ka ka ka ka ka ka ka ka ka ka ka ka ka ka ka ka ka ka ka ka ka ka ka ka ka ka ka ka ka ka ka ka ka ka ka ka ka ka ka ka ka ka ka ka ka ka ka ka ka ka ka ka ka ka ka ka ka ka ka ka ka ka ka ka ka ka ka ka ka ka ka ka ka ka ka ka ka ka ka ka ka ka ka ka ka ka ka ka ka ka ka ka ka ka ka ka ka ka ka ka ka ka ka ka ka ka ka ka ka ka ka ka ka ka ka ka ka ka ka ka ka ka ka ka ka ka ka ka ka ka ka ka ka ka ka ka ka ka ka ka ka ka ka ka ka ka ka ka ka ka ka ka ka ka ka ka ka ka ka ka ka ka ka ka ka ka ka ka ka ka ka ka ka ka ka ka ka ka ka ka ka ka ka ka ka ka ka ka ka ka ka ka ka ka ka ka ka ka ka ka ka ka ka ka ka ka ka ka ka ka ka

| Field | Outcome | Expected | Got (ASR) | Got (reference) | Diagnosis |
|---|---|---|---|---|---|
| scamType | fn | fake_kyc | - | fake_kyc | **asr**: ASR lost/changed: KYC |
| bank | fn | State Bank of India (SBI) | - | State Bank of India (SBI) | **asr**: ASR lost/changed: SBI |

### 6. en-04 (story) - fails 100% of 4 runs

- Reference: Bhaiya paanch... nahi nahi chhe hazaar rupaye gaye hai, PhonePe se, abhi abhi
- Transcript (`en-04__WilliamDev4__r0__en`): Bayaapank na hi na hi chauhaasha se hazaar rupe gai high, PhonePe se, abhiyaabi.

| Field | Outcome | Expected | Got (ASR) | Got (reference) | Diagnosis |
|---|---|---|---|---|---|
| amount | fn | 6000 | - | 6000 | **asr**: value not in the transcript |
| time | fn | today 12:00 (0 min ago) | - | today 12:00 (0 min ago) | **extractor_form**: key words survive (abhi) but the extractor fails |

### 7. en-12 (story) - fails 100% of 4 runs

- Reference: Rs. 2,50,000 debited from my Bank of Baroda account this morning at 9:30
- Transcript (`en-12__WilliamDev4__r0__en`): RS 02:50 000 debated from my Bank of Baroda account this morning at 09:30.

| Field | Outcome | Expected | Got (ASR) | Got (reference) | Diagnosis |
|---|---|---|---|---|---|
| amount | wrong | 250000 | 250 | 250000 | **asr**: value not in the transcript |

### 8. mr-12 (story) - fails 100% of 4 runs

- Reference: अडीच हजार रुपये कापले, अर्ध्या तासापूर्वी, कॅनरा बँक
- Transcript (`mr-12__WilliamDev4__r0__mr`): Adhik hazaar rupe ka play, adhyaataasaapoorvi, knaara bank.

| Field | Outcome | Expected | Got (ASR) | Got (reference) | Diagnosis |
|---|---|---|---|---|---|
| time | fn | today 11:30 (30 min ago) | - | today 11:30 (30 min ago) | **asr**: ASR lost/changed: अर्ध्या तासापूर्वी, |

### 9. hi-10 (story) - fails 100% of 4 runs

- Reference: मैंने यूपीआई आईडी rahul dot kyc at ybl पर आठ हज़ार रुपये भेजे, बीस मिनट पहले
- Transcript (`hi-10__EmmaDev4__r0__hi`): Mainne UPI ID raahul dot KYC at YBL par aath hazaar rupe bhejen bis minute pahle.

| Field | Outcome | Expected | Got (ASR) | Got (reference) | Diagnosis |
|---|---|---|---|---|---|
| suspectUpi | wrong | rahul.kyc@ybl | raahul.kyc@ybl | rahul.kyc@ybl | **asr**: value not in the transcript |

### 10. mr-06 (story) - fails 100% of 4 runs

- Reference: टेलिग्रामवर पार्ट टाइम जॉबचे टास्क दिले, मग गुंतवणूक करायला सांगितली, मी सत्तेचाळीस हजार रुपये भरले, कोटक बँकेतून
- Transcript (`mr-06__EmmaDev4__r0__mr`): Telegram par paar time job check dile, makgun tabnon ka raayla sangit li, mishrat chiz hazaar rupe bhar le, kotak bankar toon.

| Field | Outcome | Expected | Got (ASR) | Got (reference) | Diagnosis |
|---|---|---|---|---|---|
| amount | fn | 47000 | - | 47000 | **asr**: value not in the transcript |

### 11. mr-10 (story) - fails 100% of 4 runs

- Reference: UPI ID rahul dot kyc at ybl वर आठ हजार रुपये पाठवले, वीस मिनिटांपूर्वी
- Transcript (`mr-10__EmmaDev4__r0__mr`): UPI ID raahul dot KYC at YBL var aath hazaar rupe paath vaale, bis minute kaampur bhi.

| Field | Outcome | Expected | Got (ASR) | Got (reference) | Diagnosis |
|---|---|---|---|---|---|
| suspectUpi | wrong | rahul.kyc@ybl | raahul.kyc@ybl | rahul.kyc@ybl | **asr**: value not in the transcript |

### 12. hi-12 (story) - fails 75% of 4 runs

- Reference: ढाई हज़ार रुपये कटे, आधा घंटा पहले, केनरा बैंक
- Transcript (`hi-12__WilliamDev4__r0__hi`): Dhai hazaar rupe kate, aadha ghanta pahle kendr Bank.

| Field | Outcome | Expected | Got (ASR) | Got (reference) | Diagnosis |
|---|---|---|---|---|---|
| bank | fn | Canara Bank | - | Canara Bank | **asr**: ASR lost/changed: केनरा |

### 13. hi-16 (story) - fails 75% of 4 runs

- Reference: उसका नंबर था नौ नौ आठ आठ सात सात छह छह पाँच पाँच
- Transcript (`hi-16__WilliamDev4__r0__hi`): Uska number tha nau nau aath aath saat saat chaar chaar paanch paanch.

| Field | Outcome | Expected | Got (ASR) | Got (reference) | Diagnosis |
|---|---|---|---|---|---|
| suspectPhone | wrong | 9988776655 | 9988774455 | 9988776655 | **asr**: value not in the transcript |

### 14. hi-04 (story) - fails 50% of 4 runs

- Reference: उम्म... मतलब, एक आदमी ने बोला गलती से पैसे भेज दिए, वापस भेजो, तो मैंने गूगल पे से बारह हज़ार पाँच सौ रुपये भेज दिए, ये दो घंटे पहले की बात है
- Transcript (`hi-04__AvaDev4__r0__hi`): Matlab ek aadmi ne bola galti se paise bhej die vaapas bhejo to mainne Google Pay se baarah hazaar paanch sau rupe bhej die. Yah do ghante parle ki baat hai.

| Field | Outcome | Expected | Got (ASR) | Got (reference) | Diagnosis |
|---|---|---|---|---|---|
| time | fn | today 10:00 (120 min ago) | - | today 10:00 (120 min ago) | **asr**: ASR lost/changed: घंटे पहले |

### 15. hi-14 (story) - fails 25% of 4 runs

- Reference: आईसीआईसीआई बैंक के कस्टमर केयर का नंबर गूगल पे सर्च किया था, उसने बोला एक ऐप डालो, फिर मेरे अकाउंट से बीस हज़ार रुपये चले गए, लगभग एक घंटा पहले
- Transcript (`hi-14__EmmaDev4__r0__slow__hi`): ICI bank ke customer care ka number Google par search kiya tha. Usne bola ek app daalo phir mere account se bis hazaar rupe chale gae. Lagabhag ek ghanta pahle.

| Field | Outcome | Expected | Got (ASR) | Got (reference) | Diagnosis |
|---|---|---|---|---|---|
| bank | fn | ICICI Bank | - | ICICI Bank | **asr**: ASR lost/changed: आईसीआईसीआई |

### 16. en-06 (story) - fails 25% of 4 runs

- Reference: His number was nine eight seven six five, four three two one zero. He said my account will be blocked if I don't update KYC.
- Transcript (`en-06__AvaDev4__r0__phone8k__en`): His number was 98765 for 321 0. He said my account will be blocked if I don't update KYC.

| Field | Outcome | Expected | Got (ASR) | Got (reference) | Diagnosis |
|---|---|---|---|---|---|
| suspectPhone | fn | 9876543210 | - | 9876543210 | **asr**: value not in the transcript |
