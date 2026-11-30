# Turant: pitch deck text

Build for Bharat 2026 (Scaler x Wispr Flow), Round 2. Theme: Public infrastructure and civic services.

## Slide 1: Turant

**Report a UPI fraud by voice, in the golden hour.**

- A fraud victim simply talks to Turant, a **voice agent**, like a helper on a call, in their own words and language.
- It tells them what to do first, fills in the complaint as they talk, asks only for what is missing, and hands over a complete complaint, a 1930 call script and a bank message, in minutes.
- Hindi, English/Hinglish, Bengali, Tamil, Telugu, Marathi and Kannada. It also answers everyday questions and searches the web.
- The complaint is written on the device by rules, never by the AI. No account. If the AI is unreachable, a **guided flow that runs fully on the phone** takes over.
- Live: https://turant-voice.vercel.app

## Slide 2: The problem

**Stolen money can still be frozen, but only if the report is fast and complete.**

- **Losses:** ₹22,845 crore lost to cyber fraud in 2024, across 36.4 lakh financial-fraud incidents (MoS Home, Lok Sabha, Jul 2025). 2025: ₹22,495 crore across 24 lakh complaints.
- **Speed works:** 1930 / CFCFRMS has held back ₹11,158 crore in 32.8 lakh complaints, to 30 Jun 2026 (Rajya Sabha, Aug 2026).
- **Golden hour:** victims who report within about 1-3 hours may recover funds (Hyderabad Cyber Crime DCP, Jul 2024).
- **Reporting is slow:**
  - **1930:** each complaint takes 16-18 minutes to register by hand (Bihar, May 2026). Unanswered calls cost victims money, the Home Minister warned (Feb 2026).
  - **cybercrime.gov.in:** OTP login, captcha, ID upload, bank, UTR, date, amount, and a typed description of at least 200 characters. The form text is English. There is no speech input.
- A panicked person must find a 12-digit UTR in their SMS and type all this on a small keyboard. Many wait for a relative. By then the money has moved.

## Slide 3: Who suffers most

- **Senior citizens:** 1,03,488 complaints in 2025, ₹4,005 crore lost: about 4% of complaints but about 18% of the money (MHA, Aug 2026).
  - Per senior complaint: ₹4,005.12 crore ÷ 1,03,488 ≈ ₹3.87 lakh, about 4 times the overall average.
- **Indian-language users:** 870 million of India's 886 million internet users (98%) use the internet in Indian languages (IAMAI-Kantar 2024). The form is in English.
- **First-time and rural users:** 488 million internet users are rural. 140 million use voice commands, 55% of them rural (IAMAI-Kantar 2024). Talking is easy for them; an English form is not.

## Slide 4: The solution in one flow

1. **Talk.** Tap once and talk to the agent, in any of 7 languages, mixed with English if you like. It answers out loud in a sentence or two (call 1930 now, block the card or UPI) and listens again; tap to cut in.
2. **The complaint fills itself in.** A live card shows the amount, time, scam type, bank, payment app, UTR, and the fraudster's UPI ID, phone or account as they come up.
3. **No fixed script.** The agent asks only for what is missing, one thing at a time, in its own words, and follows the person if they ask about something else.
4. **Read-back by voice:** "I have noted ₹5,000 from SBI, an hour ago, a fake KYC call. Anything to correct?" Say "yes" and it opens the complaint; change anything by tapping.
5. **Ready to act:** a script for the 1930 operator; the complaint text in the portal's order, over 200 characters and free of the characters it rejects; a message for the bank; a checklist.

**Fallback:** with no AI (no keys, offline, server down, the Docker build), the same app opens on a guided flow that runs fully on the phone: it listens, asks one short question at a time and writes the same complaint.

## Slide 5: A worked example

**The user says:** "Someone called from customer care, made me install AnyDesk, and two lakh rupees went from my ICICI account yesterday at 7 pm."

**Turant fills in:**
- Amount: ₹2,00,000
- Time: yesterday, 7:00 pm
- Scam type: fake customer care (portal category: Fraud Call / Vishing)
- Bank: ICICI Bank

**Then asks, in its own words:** for the 12-digit UTR from the bank SMS, then the payment app, and the fraudster's phone or UPI ID if known; it reads everything back and opens the complaint when the user agrees.

**Hands over:** four lines to say on the 1930 call, the portal text, the bank message and the checklist. A detail the user cannot find is marked "Not known", never guessed.

## Slide 6: Why voice, and why on the device

- **Voice:** in a panic, people can talk but cannot fill forms. Speaking removes the English barrier and the typing barrier when speed matters most.
- **No server for the complaint:** extraction and the written outputs run in the page. No login, no database of victims. The agent's conversation goes to our AI server and the screen says so; the agent never types a value into the complaint (see slide 7).
- **Offline after first load:** an installable web app (PWA). If the network drops, the report stays on the phone.
- **No install:** opens from a link, SMS or QR code.
- **Privacy, stated honestly:** the browser's own speech recognition (Chrome, Edge) may process audio on the browser maker's servers. Turant's Whisper fallback runs inside the page and uploads no audio.

## Slide 7: How it works

- **Two speech recognisers behind one interface (`speech.ts`):**
  - The browser's speech recognition shows live words.
  - Turant also records the audio. If the browser returns nothing, one misheard word, or stops early (all seen on Chrome for Windows), Whisper transcribes it in the page via transformers.js and ONNX Runtime Web. For Hindi, English and Marathi it uses Oriserve's Hindi2Hinglish Whisper, which writes clean Hinglish; Bengali, Telugu, Kannada and Tamil use Indian-language fine-tunes (a Bangla whisper-small; IIT Madras IndicWhisper). About 100 MB (Bengali and Tamil about 290 MB), downloaded once, then cached; a 12-second story takes about 8 seconds.
  - Turant's own voice detection decides when the person has finished.
- **The AI talks; the rules write.** The rules read numbers, dates, banks and IDs in 7 languages, including recogniser slips ("to lock rupees" = ₹2,00,000; "9 बजकर 30 मिनट" = 9:30; a UTR read digit by digit). On the same transcripts an LLM extracting by itself invented times and scam types: 16.5% fully correct, against 43.5% for the rules then. So field values come only from the rules: reading the person's words, and reading the agent's one-sentence English restatement of them.
- **The agent:** Claude through our server, with three tools: web search, `note_report` (the restatement above) and `prepare_complaint` (opens the review screen once the person agrees). Guards: fixed instructions, search results and report fields treated as data, any reply asking for an OTP / PIN replaced (and its notes and actions dropped), personal details stripped from search queries, rate limits. Red team: 33 of 33 attack and safety cases pass, 6 of them on the report tools (an OTP is never noted, a poisoned search cannot fill the report or open it), plus 7 of 7 HTTP checks. Agent eval: 10 scripted multi-turn callers in all 7 languages plus Hinglish, 10 of 10 end with the right fields, no secret asked. On real in-page transcripts never used for tuning (dev set 7), the agent's notes lift fully-correct reports from 50.0% to 56.0%, with fewer wrong amounts (16 to 10) and times (9 to 5). Voice: natural Indian neural voices in 7 languages, phone voice as fallback.
- **Asking beats guessing:** a wrong amount on a police complaint is worse than a missing one. A spoken "₹5" is offered back as "₹5,000?". Unclear values are asked again.

## Slide 8: Measured quality

**Method:** 280 fraud reports in 7 languages, spoken by Indian neural voices (edge-tts), with noise at 15 and 5 dB, transcribed by Whisper, scored on every field. "Fully correct" = every field right, nothing invented.

| Fully correct reports | Whisper turbo | Whisper large-v3 |
|---|---|---|
| Tuning set, clean speech | 54.5% | 70.2% |
| Voices never used for tuning | 53.4% | 68.4% |
| **Blind set: 84 new sentences, never tuned on** | **52.2%** | **63.9%** |
| Reference text, no speech recognition | 100% | 100% |

- **Honest headline:** about 6 to 7 in 10 brand-new spoken reports are fully correct (blind sets: 63.9% and 68%; unseen speakers 62.7% on large-v3). The app asks for what it could not read.
- **By language** (large-v3, clean): Hindi 98%, English 91%, Marathi 73%, Tamil 66%, Telugu 61%, Kannada 46%, Bengali 44%.
- **About 92% of remaining errors** are the recogniser losing words, not the parsing.
- **Fuzz:** millions of generated amounts and times parse 100%; with one slip per number, 99.6-100%. 696 automated tests.
- **What ships in the page, measured on the same clips:** Hindi 90.0% fully correct (stock whisper-base: 13.8%), English 75.8%, Marathi 53.8% (40.0% on a voice never tuned on); on the blind set (new sentences) Hindi 91.7%, English 61.1%, Marathi 45.8%. Hindi in noise: 85.0% at 15 dB, 55.0% at 5 dB. Indian-language Whisper fine-tunes in the page (stock whisper-base: 2.5-6.3%): Telugu 68.8%, Kannada 50.0%, Tamil 50.0%, Bengali 37.5%.
- **Second blind set** (42 new cases, scored only in aggregate): large-v3 68% fully correct, 73% with unseen speakers; the in-page models 71% (69% with unseen speakers).
<!-- blind3 -->
- **Blind set 3, the headline** (42 new sentences, measured once at the 12:00 freeze, round 63): large-v3 65% fully correct (68% with unseen speakers); the in-page models 72% (73%).
<!-- /blind3 -->
- **New speakers:** 4 voices never used for tuning: large-v3 62.7% (tuned voice 71.8%), matching the blind set. In the page, Telugu 70.0%, Hindi 83.8%, Kannada 57.5% and Tamil 53.8% hold up; Marathi and English drop to about 45%.
- **Limits:** synthetic voices (edge-tts). Real phone tests in every language come next.

## Slide 9: Addressable market

**Core users: people reporting a financial fraud.**
- 24,02,579 complaints in 2025 (MHA): ÷ 365 ≈ 6,580 a day. 2024: 36,37,288 incidents.
- At stake per complaint: ₹22,495 crore ÷ 24,02,579 ≈ ₹93,600.

**Wider reach:** 870 million Indian-language internet users; 140 million voice users (IAMAI-Kantar 2024). UPI handled 25.47 billion transactions worth ₹31.53 lakh crore in Oct 2026 alone (NPCI, via media).

**Second users:** 1930 operators get a complete, ordered complaint. Banks get the UTR they need to freeze money.

**Planning number (assumption, not a forecast):** 10% of 2025's complainants ≈ 2.4 lakh reports a year, about 660 a day.

## Slide 10: Downstream dependencies, and what if they fail

| Dependency | Cost today | Risk | Fallback |
|---|---|---|---|
| Browser speech recognition | Free | Fails on some machines; may process audio off the device | In-page Whisper; typing and tapping |
| In-page Whisper models (Hinglish, IndicWhisper, Bangla), transformers.js, ONNX Runtime Web | Free, open source (Apache-2.0) | 100-290 MB first download; slow on low-end phones | Cached after first use; whisper-base if a model fails to load; typing |
| Hugging Face model hosting (Hinglish and Bengali models) | Free | Outage or policy change | Serve them from our own host, as we already do for Telugu, Kannada and Tamil |
| Static hosting and two small functions (Vercel) | Near zero | Pricing changes | Any host or our Docker image; the report flow is static and works offline |
| Neural voices (Microsoft's read-aloud voices, through `/api/tts`) | Free | An unofficial endpoint; could be limited or withdrawn | The phone's own voice, automatically |
| The agent: Claude (Anthropic) through our AI gateway, web search (DuckDuckGo / Bing) | Our existing subscription; grows with use | Needs our server up; cost per conversation at scale; 2-5 s per reply | The app opens on the guided flow, which needs no server, whenever the agent does not answer; any OpenAI-compatible model can replace it |

**Planned Indian-language ASR** for Bengali, Kannada, Tamil and Telugu: Bhashini (MeitY, 23 voice languages per its Mar 2026 announcement; we will check each language), AI4Bharat IndicConformer (open models), or Sarvam (commercial). All plug in behind the same interface. If one gets costly, we switch, or fall back to the free path.

## Slide 11: Go-to-market plan

**Reach victims where they already turn for help. These are plans; no partnership is signed.**

- **Weeks 1-4:** real-phone tests with 30-50 people across 7 languages, including seniors and first-time smartphone users.
- **Weeks 3-8:** approach one district cyber cell or state 1930 centre. After each call, operators send the Turant link by SMS or WhatsApp.
- **The official revamp:** the Home Minister directed an AI, multi-language 1930 (Jun 2026). We will offer our 7-language extractor to it.
- **Banks:** a link on fraud-reporting pages and in "report fraud" SMS.
- **QR posters** at bank branches and police stations: "Lost money to a UPI scam? Scan, speak, report."
- **Community:** senior-citizen groups, RWAs and college NSS units: "save this link before you need it".

**90-day targets:**
1. Median time from fraud to complete report under 1 hour.
2. At least 70% of reports include the UTR.
3. At least 40% in a language other than English.
4. Completion above 80% for users over 60.
5. More money held per complaint than the pilot area's baseline.

Turant keeps no server data, so we will measure with an opt-in anonymous count (language, fields filled, never content) agreed with the partner, plus the partner's records.

## Slide 12: Sustainability

- **Free for citizens, always.**
- **Near-zero running cost:** speech and understanding run on the user's phone, so one more user costs almost nothing. The report flow is static files. The agent uses a paid model, so at scale it would be capped per user or funded by the partner, with the free guided flow always available.
- **Funding to pursue:** a state police or I4C pilot; bank CSR or fraud-prevention budgets; a white-label version for banks, routed to their own fraud desk.
- **Reuse:** the engine is also a voice kit, where one config file makes a new form-filling voice app (examples in the repo: khata ledger, health intake, civic grievance).

## Slide 13: Accessibility

- **Large text:** never below 16px, with an "Aa" control for +12.5% and +25%.
- **Read-back:** the summary is spoken and shown; numbers are confirmed.
- **When speech fails:** a shorter re-ask, then choices or a big keypad, then skip. The app blames itself, never the accent.
- **Typing and tapping** for every answer. **Quiet mode** turns speech off.
- **1930 is one tap away** in the top bar. "UTR" is always explained in plain words.
- **No timeouts, no auto-advance;** reduced motion respected.
- **Lighthouse (mobile, 28 Nov):** accessibility 100, best practices 100, SEO 100, performance 96. The page loads with no third-party requests: even the fonts are served by Turant.

## Slide 14: Roadmap

1. **Server-grade Indian-language ASR** (Bhashini, IndicConformer) above the on-device models, measured on the same harness and blind sets. Bigger on-device models were measured and did not help (Kannada and Marathi whisper-small: no gain on unseen speakers).
2. **Real-phone tests** in every language, with real voices.
3. **Direct hand-off to 1930 or NCRP** if a public API appears. Today there is none, so the user files.
4. **More scam types** and payment apps.
5. **IVR and feature-phone access** for people without a smartphone.

## Slide 15: Team and links

- **Team:** Shubh Saxena and Sugandhi Agrawal.
- **Live:** https://turant-voice.vercel.app
- **Code:** https://github.com/shubhsaxena2020/turant
- **Try it:** open in Chrome or Edge, tap "Tap to speak", tell a short fraud story. No mic? Tap "No mic? See a sample".
- **Sources:** Parliament replies, official statements, NPCI and IAMAI-Kantar data, with links in `research/facts.md`.
