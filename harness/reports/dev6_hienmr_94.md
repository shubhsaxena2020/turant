# Turant pipeline eval: dev6_hienmr_94

Generated 2026-11-30T15:13:13.077Z. Extractor: `..\prototype\src\lib\extract.ts`. 42 cases, 72 ASR transcripts scored.
Speech: edge-tts Indian neural voices (2 per language, 3 for en) -> 16 kHz mono -> optional synthetic noise -> local Whisper large-v3-turbo (int8, OpenVINO) with the language token forced -> `extractFields` / `interpret` / `parseCorrection`. Fixed clock: Sat Nov 21 2026 12:00:00 GMT+0530 (India Standard Time).

## Headline

| Input | Runs | Case fully correct % | Unambiguous-only % | Field P | Field R | Field F1 | WER % | CER % |
|---|---|---|---|---|---|---|---|---|
| Reference text (perfect ASR) | 42 | 100.0 | 100.0 | 100.0 | 100.0 | 100.0 | - | - |
| ASR clean, normal rate | 0 | - | - | - | - | - | - | - |
| ASR noise 15 dB | 0 | - | - | - | - | - | - | - |
| ASR noise 5 dB | 0 | - | - | - | - | - | - | - |
| ASR rate -15% / +15% | 0 | - | - | - | - | - | - | - |
| ASR all (forced language) | 72 | 61.1 | 61.1 | 91.9 | 84.6 | 88.1 | 77.4 | 83.2 |

**Ceiling for extract.ts work alone** (every `extractor` and `extractor_form` error below fixed, ASR unchanged): -% of clean runs and 62.5% of all runs fully correct. Per language (clean): hi -%, en -%, bn -%, ta -%, te -%, mr -%, kn -%. The rest needs ASR changes.

"Case fully correct": every expected field right and nothing spurious. Field P/R/F1 are micro-averaged over all fields (a wrong value counts as both a false positive and a false negative). WER/CER are against the native-script reference after light normalisation; Whisper's choice of digits vs number words and Latin vs native script inflates them, so read WER as relative, not absolute.

## Per field

| Field | Support | Ref P | Ref R | Ref F1 | ASR-clean P | ASR-clean R | ASR-clean F1 | ASR-all F1 |
|---|---|---|---|---|---|---|---|---|
| amount | 42 | 100.0 | 100.0 | 100.0 | - | - | - | 82.9 |
| time | 28 | 100.0 | 100.0 | 100.0 | - | - | - | 88.2 |
| scamType | 35 | 100.0 | 100.0 | 100.0 | - | - | - | 99.2 |
| bank | 14 | 100.0 | 100.0 | 100.0 | - | - | - | 93.3 |
| paymentApp | 14 | 100.0 | 100.0 | 100.0 | - | - | - | 80.0 |
| utr | 7 | 100.0 | 100.0 | 100.0 | - | - | - | 66.7 |
| suspectUpi | 0 | - | - | - | - | - | - | - |
| suspectPhone | 0 | - | - | - | - | - | - | - |
| suspectAccount | 0 | - | - | - | - | - | - | - |
| intent | 0 | - | - | - | - | - | - | - |
| **micro** | 140 | 100.0 | 100.0 | 100.0 | - | - | - | 88.1 |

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
| clean | 36 | 66.7 | 89.3 | 77.2 | 83.1 |
| fast null dB | 9 | 55.6 | 88.9 | 76.5 | 81.6 |
| phone8k null dB | 9 | 66.7 | 88.9 | 79.4 | 84.8 |
| pink10 10 dB | 9 | 33.3 | 82.8 | 78.7 | 83.0 |
| slow null dB | 9 | 66.7 | 86.8 | 75.9 | 84.3 |

| SNR (clean = all base clips) | Runs | Fully correct % | Field F1 | WER % |
|---|---|---|---|---|
| clean | 63 | 65.1 | 88.8 | 77.3 |
| 10 dB | 9 | 33.3 | 82.8 | 78.7 |

| Voice (clean, normal rate) | Runs | Fully correct % | Field F1 | WER % | CER % |
|---|---|---|---|---|---|

| Rate (clean) | Runs | Fully correct % | Field F1 | WER % |
|---|---|---|---|---|
| +0% | 36 | 66.7 | 89.3 | 77.2 |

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
| clean | 29 | 29 (100%) | 0 (0%) | 0 (0%) | 0 |
| 10 dB | 9 | 8 (89%) | 1 (11%) | 0 (0%) | 0 |

| Field | Errors | asr | extractor_form | extractor |
|---|---|---|---|---|
| amount | 14 | 14 | 0 | 0 |
| time | 8 | 8 | 0 | 0 |
| paymentApp | 8 | 7 | 1 | 0 |
| utr | 4 | 4 | 0 | 0 |
| bank | 3 | 3 | 0 | 0 |
| scamType | 1 | 1 | 0 | 0 |

| Lang | Errors | asr | extractor_form | extractor |
|---|---|---|---|---|
| hi | 8 | 8 | 0 | 0 |
| en | 4 | 3 | 1 | 0 |
| mr | 26 | 26 | 0 | 0 |

## Biggest failure clusters (field x language x cause)

| # | Field | Lang | Cause | Outcome | Runs broken | Cases |
|---|---|---|---|---|---|---|
| 1 | amount | mr | asr | wrong | 8 | d6mr-01 d6mr-02 d6mr-03 d6mr-05 |
| 2 | paymentApp | hi | asr | fn | 4 | d6hi-04 |
| 3 | time | mr | asr | fn | 4 | d6mr-03 d6mr-06 |
| 4 | amount | mr | asr | fn | 3 | d6mr-02 d6mr-04 |
| 5 | paymentApp | mr | asr | fn | 3 | d6mr-04 |
| 6 | utr | hi | asr | wrong | 2 | d6hi-05 |
| 7 | amount | en | asr | wrong | 2 | d6en-01 |
| 8 | time | mr | asr | wrong | 2 | d6mr-04 |
| 9 | utr | mr | asr | wrong | 2 | d6mr-05 |
| 10 | bank | mr | asr | fn | 2 | d6mr-06 |
| 11 | time | hi | asr | wrong | 1 | d6hi-01 |
| 12 | amount | hi | asr | fn | 1 | d6hi-02 |
| 13 | paymentApp | en | extractor_form | fn | 1 | d6en-04 |
| 14 | bank | en | asr | fn | 1 | d6en-06 |
| 15 | time | mr | asr | fp | 1 | d6mr-02 |
| 16 | scamType | mr | asr | fn | 1 | d6mr-04 |

## Worst 40 failures

Ranked by the share of a case's ASR runs (all voices, noise, rates) that are not fully correct, at most 6 per language. Transcript shown is one failing run (clean run first where possible).

### 1. d6hi-04 (story) - fails 100% of 4 runs

- Reference: एक औरत ने फ़ोन करके कहा कि उसने गलती से मेरे फ़ोनपे पर पाँच हज़ार रुपये भेज दिए, मैंने कल सुबह दस बजे पैसे वापस भेज दिए
- Transcript (`d6hi-04__VivienneDev6__r0__hi`): Ek aurat ne phone karke kaha ki usne galti se mere phone par paanch hazaar roope bhej die. Mainne kal subah das baje paise vaapas bhej die.

| Field | Outcome | Expected | Got (ASR) | Got (reference) | Diagnosis |
|---|---|---|---|---|---|
| paymentApp | fn | PhonePe | - | PhonePe | **asr**: ASR lost/changed: फ़ोनपे |

### 2. d6mr-04 (story) - fails 75% of 4 runs

- Reference: एका बाईंनी फोन करून सांगितले की चुकून माझ्या फोनपे वर पाच हजार रुपये पाठवले, मी काल सकाळी दहा वाजता पैसे परत पाठवले
- Transcript (`d6mr-04__VivienneDev6__r0__fast__mr`): Eka bina phone karoon saangit lekar chukoon maajha phone par varpa chha hazaar rupe paath vaath vaale, mikaal sarkaari dhaabaajta paise par paath vaale.

| Field | Outcome | Expected | Got (ASR) | Got (reference) | Diagnosis |
|---|---|---|---|---|---|
| amount | fn | 5000 | - | 5000 | **asr**: value not in the transcript |
| paymentApp | fn | PhonePe | - | PhonePe | **asr**: ASR lost/changed: फोनपे |

### 3. d6mr-03 (story) - fails 75% of 4 runs

- Reference: जेवणाच्या ऑर्डरचा रिफंड आला नाही, गुगलवर कस्टमर केअर नंबर शोधून फोन केला, त्यांनी एक अॅप टाकायला लावले आणि अर्ध्या तासापूर्वी पेटीएम वरून चौदा हजार नऊशे नव्व्याण्णव रुपये गेले
- Transcript (`d6mr-03__VivienneDev6__r0__mr`): Javnaachak order refer aalaana hi. Google var customer care number showroom phone kela, tainni ek kapta kaayla laabh le aani aradhya taaza poorvi Paytm varun chaudah hazaar nau se navve anavy anavy anavy anavy anavy anvy do.

| Field | Outcome | Expected | Got (ASR) | Got (reference) | Diagnosis |
|---|---|---|---|---|---|
| amount | wrong | 14999 | 14900 | 14999 | **asr**: value not in the transcript |

### 4. d6mr-05 (story) - fails 75% of 4 runs

- Reference: ट्रान्झॅक्शन आयडी तीन एक चार एक पाच नऊ दोन सहा पाच तीन पाच आठ, आणि रक्कम दोन हजार तीनशे रुपये होती
- Transcript (`d6mr-05__VivienneDev6__r0__mr`): Tranaction ID tin, ek chaar, ek paanch nau, don, saat, paanch, tin, paanch, aath, aani rakam don, hazaar tin shuroo par hoti.

| Field | Outcome | Expected | Got (ASR) | Got (reference) | Diagnosis |
|---|---|---|---|---|---|
| amount | wrong | 2300 | 2003 | 2300 | **asr**: value not in the transcript |
| utr | wrong | 314159265358 | 314159275358 | 314159265358 | **asr**: value not in the transcript |

### 5. d6mr-06 (story) - fails 75% of 4 runs

- Reference: कोणीतरी सांगितले की माझ्या क्रेडिट कार्डचे पॉइंट्स संपतील, मी त्याला ओटीपी सांगितला, आणि तीन दिवसांपूर्वी माझ्या कोटक कार्डमधून एक लाख पंधरा हजार रुपये गेले
- Transcript (`d6mr-06__VivienneDev6__r0__pink10__mr`): Poornitri sangitle ki maajha credit card ki pahunch sampagat, nipyaala OTP sangitla, aani tin vikshaanpur bhi maajhaakotak cardam dhoondh ek laakh pandrah hazaar rupe ke lie.

| Field | Outcome | Expected | Got (ASR) | Got (reference) | Diagnosis |
|---|---|---|---|---|---|
| time | fn | -3d 12:00 (4320 min ago) | - | -3d 12:00 (4320 min ago) | **asr**: ASR lost/changed: तीन दिवसांपूर्वी |

### 6. d6mr-02 (story) - fails 50% of 4 runs

- Reference: व्हॉट्सअॅपवर व्हिडिओ लाईक करण्याची पार्ट टाइम जॉब दिली, मग पैसे भरायला लावले, माझ्या बँक ऑफ बडोदा खात्यातून बासष्ट हजार रुपये गेले
- Transcript (`d6mr-02__RemyDev6__r0__mr`): Bahut saphar video lai karni achchhi part time job dilli, mug paise bhara ilaalaab le, maajha Bank of Badoda khaatiyaatun baadhaas hazaar rupe ke lie.

| Field | Outcome | Expected | Got (ASR) | Got (reference) | Diagnosis |
|---|---|---|---|---|---|
| amount | fn | 62000 | - | 62000 | **asr**: value not in the transcript |

### 7. d6hi-05 (story) - fails 50% of 4 runs

- Reference: ट्रांज़ैक्शन आईडी है तीन एक चार एक पाँच नौ दो छह पाँच तीन पाँच आठ, और रकम दो हज़ार तीन सौ रुपये थी
- Transcript (`d6hi-05__RemyDev6__r0__hi`): Transaction ID hai tin ek chaar, ek paanch nau do, chhah paanch tin paanch chaar aur rakam do hazaar tin sau rupe thi.

| Field | Outcome | Expected | Got (ASR) | Got (reference) | Diagnosis |
|---|---|---|---|---|---|
| utr | wrong | 314159265358 | 314159265354 | 314159265358 | **asr**: value not in the transcript |

### 8. d6en-01 (story) - fails 50% of 4 runs

- Reference: I was selling my old sofa online, the buyer sent a QR code to receive money, and when I scanned it 8,750 rupees went from my account the day before yesterday in the afternoon
- Transcript (`d6en-01__RemyDev6__r0__en`): I was selling my old sofa online. The buyers and a QR code to receive money and when I scan it 8000 750 rupees went from my account the day before yesterday in the afternoon.

| Field | Outcome | Expected | Got (ASR) | Got (reference) | Diagnosis |
|---|---|---|---|---|---|
| amount | wrong | 8750 | 8000 | 8750 | **asr**: value not in the transcript |

### 9. d6mr-01 (story) - fails 50% of 4 runs

- Reference: मी जुना सोफा ऑनलाइन विकत होतो, खरेदीदाराने पैसे पाठवण्यासाठी क्यूआर कोड पाठवला, स्कॅन करताच परवा दुपारी माझ्या खात्यातून आठ हजार सातशे पन्नास रुपये गेले
- Transcript (`d6mr-01__VivienneDev6__r0__slow__mr`): Miduna sofa online vikat hote, khare di daaraane paise paathavaaniya saathi QR code paath vaala, skrnkartaaj parvaadh dubaadi maajha khaatiyaatoon aath hazaar saath se padhana srpegi le.

| Field | Outcome | Expected | Got (ASR) | Got (reference) | Diagnosis |
|---|---|---|---|---|---|
| amount | wrong | 8750 | 8060 | 8750 | **asr**: value not in the transcript |

### 10. d6hi-01 (story) - fails 25% of 4 runs

- Reference: मैं अपना पुराना सोफ़ा ऑनलाइन बेच रहा था, खरीदार ने पैसे लेने के लिए क्यूआर कोड भेजा, स्कैन करते ही परसों दोपहर को मेरे खाते से आठ हज़ार सात सौ पचास रुपये चले गए
- Transcript (`d6hi-01__RemyDev6__r0__hi`): Main apna puraana sofa online bech raha tha. Kharidaar ne paise lene ke lie QR code bheja, scan karte hi par sau dophar ko mere khaate se aath hazaar saat sau pachaas rupe chale gae.

| Field | Outcome | Expected | Got (ASR) | Got (reference) | Diagnosis |
|---|---|---|---|---|---|
| time | wrong | -2d 14:00 (2760 min ago) | -1d 14:00 (1320 min ago) | -2d 14:00 (2760 min ago) | **asr**: ASR lost/changed: परसों |

### 11. d6hi-02 (story) - fails 25% of 4 runs

- Reference: व्हाट्सऐप पर वीडियो लाइक करने की पार्ट टाइम जॉब दी, फिर पैसे जमा करवाए, मेरे बैंक ऑफ़ बड़ौदा खाते से बासठ हज़ार रुपये चले गए
- Transcript (`d6hi-02__RemyDev6__r0__pink10__hi`): Bhaag saahab par video like karne ki part time job thi. Phir paise jama karvae. Mere bank of badauda khaate se baad tak hazaar rupe chale gae.

| Field | Outcome | Expected | Got (ASR) | Got (reference) | Diagnosis |
|---|---|---|---|---|---|
| amount | fn | 62000 | - | 62000 | **asr**: value not in the transcript |

### 12. d6en-04 (story) - fails 25% of 4 runs

- Reference: A lady called saying she sent five thousand rupees to my PhonePe by mistake, so I sent it back yesterday morning at ten
- Transcript (`d6en-04__RemyDev6__r0__pink10__en`): A lady called saying she sent 5000 rupees to my phone PEE by mistake, so I sent it back yesterday morning at 10.

| Field | Outcome | Expected | Got (ASR) | Got (reference) | Diagnosis |
|---|---|---|---|---|---|
| paymentApp | fn | PhonePe | - | PhonePe | **extractor_form**: key words survive (PhonePe) but the extractor fails |

### 13. d6en-06 (story) - fails 25% of 4 runs

- Reference: Someone said my credit card points would expire, I told him the OTP, and one lakh fifteen thousand rupees went from my Kotak card three days ago
- Transcript (`d6en-06__VivienneDev6__r0__pink10__en`): Someone said my credit card points would expire. I told him the OTP and 1 lakh 15000 rupees were from my Kulta card 3 days ago.

| Field | Outcome | Expected | Got (ASR) | Got (reference) | Diagnosis |
|---|---|---|---|---|---|
| bank | fn | Kotak Mahindra Bank | - | Kotak Mahindra Bank | **asr**: ASR lost/changed: Kotak |
