# Turant: finale pitch (Scaler × Wispr Flow, Build for Bharat, 13 Dec 2026)

For Shubh and Sugandhi, presenting live. Every number here has a line in [SOURCES.md](SOURCES.md) with its source and caveat. If a number changes, change it in both files. Judges compare what you say with the slides.

The demo is **Call Turant**: a voice call in the browser (`?mode=call`), done live from a phone. Option A was chosen on 5 Dec: `next` (6b99b26) is now live on prod as deployment `dpl_H7X4P9yV8dxdrMeqYQkFFvZEKupu`, at `https://turant-voice.vercel.app/?mode=call`. The rollback target is `dpl_3B7tir3CaxQ49iehYUQcoCranaW9`, which has no call mode. See [RUN_SHEET.md](RUN_SHEET.md), "Which URL and which build", for the alias gotcha and the rollback steps.

---

## Deck: 7 slides

### Slide 1: The golden hour is lost to a queue and a form

- In 2024, Indians lost **₹22,845 crore** to cyber fraud, in **36.4 lakh** incidents. That is about 3× the loss in 2023.
- Money can still be frozen if it is reported within about **1–3 hours**. The 1930 helpline has held **₹11,158 crore** this way.
- Registering one 1930 complaint by hand takes **16–18 minutes**. Regional-language support is "planned".
- **870 million** Indians use the internet in Indian languages. Seniors lost **₹4,005 crore** in 2025.

*Speaker line:* "When fraud takes your money, the clock starts. Most people spend that hour in panic: searching, in English, for a number they can trust."

### Slide 2: Call Turant

- A phone call with an agent, in the browser. No app and no login. You talk the way you would to a person, in Hindi, English, Hinglish or Kannada.
- It tells you the **next step first**: call 1930, block the card, which bank number to call.
- It writes the complaint down **while you talk**: amount, time, scam type and bank.
- You can interrupt it at any time (tap), and it stops.

### Slide 3: The live demo (what you are about to see)

1. "Hi Turant, who are you?" It introduces itself in one breath.
2. "Yesterday at 7 pm I lost 5000 rupees from my SBI account…" It says "Okay.", gives the first step, and the report card fills in.
3. "What exactly should I say when I call 1930?" A script appears on screen, filled with your details.
4. "What is the official SBI number…?" It gives SBI's official number and says where the number came from.
5. "Should I tell them the OTP?" No: it never asks for or accepts an OTP, PIN or password.
6. (If time allows) a fraud story told in Hinglish, in a second call set to Hindi.

### Slide 4: An agent with six tools, not a chatbot

| Tool | What it does |
|---|---|
| `bank_helpline` | Gives a bank's number **only** from Turant's saved list of official numbers (12 banks and apps, each checked on the bank's own site on 5 Dec). If it isn't sure which bank you said, it asks you. |
| `turant_guide` | The 1930 call script, the golden-hour steps, and a warning message for family, filled in with your details. |
| `note_report` | Your words are rewritten as one English sentence. Our own rules extractor (7 languages) reads the facts out of that sentence, not the AI. |
| `prepare_complaint` | The complaint, in the order the cybercrime.gov.in form asks for it. |
| `web_search` / `deep_research` | Live lookups. **If the web can't be reached, Turant says so** and then uses its saved notes from official sources. |

The model is Claude Sonnet 5.5. The voice runs in the phone's browser and the agent server streams its answer, so Turant starts speaking the first sentence while the rest is still being written.

### Slide 5: Honest by design

- **Ask, don't guess.** If it hears "SSI bank", it doesn't pick a bank. It asks "Did you say ICICI or SBI?" A wrong helpline number is worse than no number.
- **Honest degrade.** If live search fails, it says "I couldn't check online just now", then uses saved official notes. It never pretends.
- **Never the secrets.** It never asks for an OTP, PIN or password, and it can't move money. 33/33 red-team cases passed on the agent (30 Nov).
- **The person stays in control.** You can interrupt any reply. Turant prepares the complaint, and you file it yourself.

*Speaker line:* "In fraud, a confident wrong answer is the scam. Turant is built to say 'I'm not sure' out loud."

### Slide 6: Measured, not claimed

All of these are spoken test calls (synthetic Indian voices, real audio through the real app). Each call is scored **correct**, **honest-degrade** (it said it couldn't check and gave a safe answer) or **wrong**.

| Set | Correct / honest-degrade / wrong | Note |
|---|---|---|
| Dev set, 15 calls (tuned on) | **13 / 2 / 0** (5 Dec, run 12); **12 / 2 / 1** (run 13) | The one "wrong" in run 13 was a home-network stall, not an answer |
| Held-out set 2, 7 calls, run once | **3 / 1 / 3** | Found two real bugs: misheard bank names and quiet speech onset |
| Held-out set 3, 8 new calls, run once after the fixes | **7 / 1 / 0** | Never seen during tuning |

- **Speed:** you hear Turant (a short "Okay." or "Achha.") a median **3.7 s** after you stop talking (p90 5.2 s). The answer itself starts at about 7.6 s (small sample).
- **Tests:** 278/278 app tests and 47/47 agent-server tests pass.

*Speaker line:* "We show the held-out set that went badly, because that is the one that taught us something."

### Slide 7: Limits, then next

**Limits (we say them first):**

- The agent server runs on our team laptop, behind a tunnel. It is not production hosting.
- Live search has no paid key today, so web questions often run on saved notes (the honest-degrade path).
- On the phone, a pause of more than about 2 s in the middle of a statement ends your turn. Speak each sentence in one breath.
- One home network stalls about 1 in 6 requests for 10–19 s. On stage we use mobile data.
- The test voices are synthetic. No large real-user test has been done yet.

**Next:**

1. Host the agent properly, add a search key, and add prompt caching.
2. Test with 30–50 real people on real phones, in every language.
3. Run one pilot with a district cyber cell or a state 1930 centre: they send the Turant link by SMS after each call.
4. Add Indian-language speech (Bhashini, AI4Bharat or Sarvam) for the weaker languages.

---

## Script: 3 minutes (about 420 words)

Time marks are cumulative. Lines in quotes are what you say. The live demo sits inside the script; the run-sheet ([RUN_SHEET.md](RUN_SHEET.md)) has the exact phrases and a fallback line for each step.

**0:00 – 0:25 · Problem (slide 1)**
"Last year Indians lost twenty-two thousand crore rupees to cyber fraud. Money can still be frozen if you report it within about an hour, and the 1930 helpline has saved eleven thousand crore that way. But in that hour, a frightened person is searching, in English, for a number they can trust. And registering one complaint by hand takes sixteen minutes."

**0:25 – 0:40 · Product (slide 2)**
"Turant is a phone call with an agent, in the browser. You talk to it in Hindi, English or Kannada. It tells you what to do first, and it writes your complaint while you talk."

**0:40 – 2:00 · Live demo (slide 3; phone on screen)**
Follow the run-sheet, call 1: intro, the story, the 1930 script, the SBI helpline, then the OTP refusal. While Turant answers, say one line at most:

- After the story: "It said 'Okay' at once, gave the first step, and the card filled itself: amount, time, bank."
- After the helpline: "That number is from SBI's own site. It even says when it was checked."
- After the OTP turn: "It never asks for an OTP, whatever you say."

**2:00 – 2:25 · Honest by design (slide 5)**
"Two things we built on purpose. First, if Turant isn't sure, it asks. When it hears 'SSI bank', it asks 'ICICI or SBI?', because a wrong helpline number is how scams work. Second, when it can't check online, it says so."

**2:25 – 2:45 · Numbers (slide 6)**
"We test with spoken calls and keep held-out sets. One held-out set went badly, three wrong out of seven. We fixed the causes, and on a new set it scored seven correct, one honest 'couldn't check', zero wrong. You hear Turant about three and a half seconds after you stop talking."

**2:45 – 3:00 · Limits and ask (slide 7)**
"It's a prototype: the agent runs on our laptop, and the voices we tested with are synthetic. Next is real people on real phones, and one pilot with a 1930 centre. Thank you."

---

## Script: 90 seconds (about 210 words)

Use this if the slot is short or the demo is cut. Without a live demo, show slides 1, 2, 5 and 6.

**0:00 – 0:15**
"Last year Indians lost twenty-two thousand crore rupees to cyber fraud. Money can be frozen if you report it within about an hour. But a frightened person spends that hour searching, in English, for a number they can trust."

**0:15 – 0:30**
"Turant is a phone call with an agent, in your language. It tells you the first step, gives you your bank's official number, and writes your complaint while you talk."

**0:30 – 1:05 · One live turn** (run-sheet call 2: the Hinglish story, in a call set to Hindi)
"Listen: it says 'Achha' right away, then the first step, and the card fills in."

**1:05 – 1:20**
"It's built to be honest. If it isn't sure which bank you said, it asks; it never guesses a number. If it can't check online, it says so. And it never asks for an OTP."

**1:20 – 1:30**
"On spoken test calls it hasn't seen before: seven correct, one honest 'couldn't check', zero wrong. Next is real phones, and a pilot with a 1930 centre. Thank you."
