# Round 2 submission checklist

Deadline: **Mon 30 Nov 2026, 11:59 pm**. The form fields and the YouTube text are in [`SUBMISSION.md`](SUBMISSION.md). This file covers what is ready, what only Shubh can do, and where every number in the deck comes from.

## Organisers' emails checked (29 Nov, 17:00 IST)

Read: "Round 2 is live" (27 Nov) and "~31 hours left in Round 2" (29 Nov), from the Scaler × Wispr Flow Hackathon. **Deadline: Mon 30 Nov, 11:59 PM** (the submit button turns off; late entries are not accepted). Required: public repo + `docker compose up`, a public YouTube walkthrough, and an investment-style idea deck. A deployed link is optional. If a required item is missing, the submission is incomplete. The deck is checked against the code.

| Requirement (from the emails) | Our status | Evidence | Action |
|---|---|---|---|
| Public repo | Done | github.com/shubhsaxena2020/turant, visibility PUBLIC (checked with `gh`, 29 Nov) | None |
| `docker compose up` starts the app on a fresh clone, no extra steps | Done | Strict check (fresh clone, empty cache, no .env): 382 s on 773b67c (agent mode, the last app change; the guided fallback is what Docker runs), judge flows pass in typed / Hindi / Telugu with a scam type in all three, no page errors (`harness/JOURNAL.md`) | Re-run on the final commit (done after every app change) |
| Env vars and API keys listed in the README | Done (made explicit 29 Nov) | README "Environment variables and API keys" table: none needed for Docker; optional `TURANT_PORT`, brain and `/api/chat` variables | None |
| Core flow works | Done | Live site and Docker: story → fields → complaint, 7 languages | None |
| Video walkthrough: **public** YouTube link showing the prototype running and its core flow | **Shubh** | `demo/turant_demo_landscape.mp4` (1:52) shows the core flow | Upload as **Public**, paste the link (see below) |
| Idea deck: problem and solution, addressable market, downstream dependencies (voice providers, models, APIs), go-to-market | Done (titles now match these words) | `deck/Turant-pitch-deck.pdf`: slides 2/4 problem and solution, 9 "Addressable market", 10 "Downstream dependencies", 11 "Go-to-market plan" | Attach / link it in the form |
| Deck matches the code | Fixed 29 Nov | Slide 10 said "LLM or paid API: none used", stale since Talk to Turant and the neural voices; now lists Claude via our gateway, web search and Microsoft's neural voices, with fallbacks. Red-team figure updated to 27 + 7. Slide 12 notes the conversation's cost | None |
| Deployed link (optional) | Done | https://turant-voice.vercel.app (live bundle checked after each deploy) | Paste in the form |
| "Build it with Wispr Flow" (dictate requirements, prompts, README, deck) | Process advice, not a submission item | — | Shubh: mention in the form if there is a field for it |
| Eligibility | **Shubh** | — | The 18+ question stays with you |

## Only Shubh can do these

- [ ] **Eligibility (18+ question):** read the FAQ / form wording and answer it yourself. Nothing here answers it for you.
- [ ] **State** field in the form.
- [ ] **Upload the demo video** to YouTube as **Public** (the organisers' emails say "public YouTube link"; Unlisted risks being marked incomplete) (`demo/turant_demo_landscape.mp4`, 1:52), using the title and description in `SUBMISSION.md`, and paste the youtu.be link into the form.
- [ ] **Try it with your own voice** on your phone: open https://turant-voice.vercel.app, tap "Tap to speak", tell a short fraud story in Hindi or English. Expect most fields filled; the app asks for the rest.
- [ ] **Submit the form.** It is final once the links verify.

## Ready (checked 28 Nov)

| Deliverable | Where | Checked |
|---|---|---|
| Live app | https://turant-voice.vercel.app | Live bundle matches the build; Lighthouse mobile 96 / 100 / 100 / 100; 360 / 412 / 1280 px; offline reload |
| Code | https://github.com/shubhsaxena2020/turant (public) | `docker compose up` from a fresh clone builds and serves all three self-hosted speech models (fixed 28 Nov; before that Kannada and Tamil were silently missing) |
| Pitch deck | `deck/Turant-pitch-deck.pdf` (15 pages, 0.4 MB), text in `deck/DECK.md` | Numbers traced below; no slide overflows |
| Demo video | `demo/turant_demo_landscape.mp4` (1:52), `demo/turant_demo_vertical.mp4` | Under the 3-minute limit; not uploaded |
| Tests | app 180, parsers 152, voice kit 261 | All pass |
| Judges' quick guide | `JUDGES.md`, one page as `docs/Turant-judges-guide.pdf` (attach or link it if the form allows) | Every step and sample checked on the live site, 28 Nov |

## Demo video: shot list (the existing 1:52 cut)

| Time | On screen | Caption / voice |
|---|---|---|
| 0:00-0:16 | Home screen: "Lost money to a scam? Just tell me what happened." | The first hour decides whether money can be frozen; reporting means a phone queue or a long English form with a 12-digit number. |
| 0:16-0:24 | "Speaking Hindi" chosen once, "Tap to speak" | Turant turns reporting into a conversation. |
| 0:24-0:40 | Listening bar with live waveform | A real recorded Hindi caller: "Yesterday at 7 pm a customer care call came, he made me download AnyDesk, and took two lakh rupees from my HDFC account." |
| 0:40-0:48 | "Turning your voice into words" | Transcribed on the phone itself; amount, time, scam type and bank go straight into the complaint. |
| 0:48-1:04 | "Please read the 12-digit UTR number", big keypad | It asks only for what is missing, one thing at a time. |
| 1:04-1:20 | "Is this right?" read-back: ₹2,00,000, 26 Nov 7:00 pm, fake customer care, HDFC Bank | Anything can be changed by tapping or saying it; anything unknown is left for the 1930 operator, never guessed. |
| 1:20-1:28 | "Your complaint is ready", 1930 call script | What to say on the 1930 call. |
| 1:28-1:52 | The written complaint in the portal's order, "Copy the whole complaint" | Seven Indian languages, a complete complaint in minutes, nothing to install. |

If it is re-shot: same order, a real phone screen, one Indian-language speaker other than Hindi, and keep it under 3 minutes.

## Links

- Live: https://turant-voice.vercel.app
- Code: https://github.com/shubhsaxena2020/turant
- Measurement log: `harness/JOURNAL.md`; overnight backlog: `harness/BACKLOG.md`

## Where every number in the deck comes from

Recomputed on 28 Nov from the round-58 reports in `harness/reports/` (current rules). "Clean" = no added noise, normal speed.

| Deck claim (slide 8 unless noted) | Value | Report(s) |
|---|---|---|
| Tuning set, clean: turbo / large-v3 | 54.5% / 70.2% | `round65`, `lv3r65` |
| Voices never used for tuning: turbo / large-v3 | 53.4% / 68.4% | `round58`, `lv3r58` (held-out voices) |
| Blind set 1 (84 sentences): turbo / large-v3 | 52.2% / 63.9% | `blind_turbo_r65`, `blind_lv3_r65` |
| By language, large-v3: hi 98, en 91, mr 73, ta 66, te 61, kn 46, bn 44 | | `lv3r58` |
| In-page Hinglish model: Hindi 90.0, English 75.8, Marathi 53.8 (held-out voice 40.0) | | `swift58` |
| In-page, Hindi in noise: 85.0% at 15 dB, 55.0% at 5 dB | | `swift58` |
| In-page on blind set 1: Hindi 91.7, English 61.1, Marathi 45.8 | | `blind_swift58` |
| In-page Indian-language models: Telugu 68.8, Kannada 50.0, Tamil 50.0, Bengali 37.5 | | `te_page58`, `kn_page58`, `ta_page58`, `bn_page58` |
| Unseen speakers, large-v3: 62.7% (tuned voice 71.8%) | | `unseen_report.mjs lv3r65 unseen_lv3_65` |
| Unseen speakers, turbo: 47.1% | | `unseen_report.mjs round58 unseen_turbo_58` |
| Unseen, in-page: Hindi 83.8, English 47.5, Marathi 43.8; Telugu 70.0, Kannada 57.5, Tamil 53.8, Bengali 38.5 | | `unseen_swift65`; `te/kn/ta/bn_unseen65` |
| Blind set 2: large-v3 68% / 73% unseen; in-page 71% / 69% | | `blind2_report.sh 56` (frozen after three aggregate scorings) |
| "About 92% of remaining errors are the recogniser" | | Round 21 error split on turbo (`harness/JOURNAL.md`); round 58 in-page bn/te/kn/ta: 69 of 72 |
| 696 automated tests (slide 8) | | app 249 + parsers 152 + kit 261 + assistant 12 + quiz 11 + brain 11, all pass (30 Nov, agent mode) |
| Lighthouse 96 / 100 / 100 / 100 (slide 13) | | live site, 28 Nov |
| Blind set 3 (headline) | **pending** | scored once at the 12:00 IST freeze by `harness/blind3_report.sh --final` |

Population and fraud figures (slides 2, 3, 9) come from the sources in `research/facts.md`, not the harness.
