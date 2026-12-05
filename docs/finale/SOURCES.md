# Sources for every number in the finale pitch

Each row: the number as said, where it comes from, and the caveat to give if asked. Repo paths are on branch `next`. Problem statistics are copied from `research/facts.md`, which has the full links.

## Problem (slide 1)

| Number | Source | Caveat |
|---|---|---|
| ₹22,845 crore lost in 2024 (₹22,845.73 cr) | MoS Home, Lok Sabha written reply, 22 Jul 2025 (`research/facts.md` line 6) | Covers reported fraud only (NCRP + CFCFRMS) |
| 36.4 lakh incidents in 2024 (36,37,288) | Same reply | Same |
| "about 3× 2023" | ₹22,845.73 cr vs ₹7,465.18 cr (same reply) | Our own arithmetic: 3.06× |
| Golden hour, 1–3 hours | Hyderabad Cyber Crime DCP, Jul 2024, via Telangana Today (`facts.md` line 18) | Police guidance, not a hard rule |
| ₹11,158 crore saved by 1930 | MoS Home, Rajya Sabha reply, 12 Aug 2026, as of 30 Jun 2026 (`facts.md` line 12) | "Saved" means blocked or put on hold, not refunded |
| 16–18 minutes to register a complaint | Bihar state officials, May 2026, via media (`facts.md` line 33) | One state's figure |
| 870 million Indic-language internet users | IAMAI-Kantar 2024 report, primary PDF (`facts.md` line 44) | Industry body |
| ₹4,005 crore lost by seniors in 2025 | MHA Rajya Sabha reply, about 5 Aug 2026 (`facts.md` line 8) | 1,03,488 complaints |

## Product (slides 2–4, 6)

| Claim | Source | Caveat |
|---|---|---|
| Six tools | `brain/call.mjs` `ALL_CALL_TOOLS`: web_search, note_report, prepare_complaint, deep_research, bank_helpline, turant_guide | |
| 12 banks and apps in the saved helpline list, checked 5 Dec | `brain/helplines.json` (SBI, HDFC, ICICI, Axis, Kotak, PNB, BoB, Canara, Union, Yes, IDFC FIRST, PhonePe) | Numbers can change after 5 Dec. Turant says the date aloud |
| "Did you say ICICI or SBI?" on an unclear bank name | `brain/tools.mjs` (`SAID_AS` check in `bankHelpline`), commit cbeb6cd; brain tests | Covers the 12 saved banks. For other banks it says to use the number on the card or in the official app |
| Says "couldn't check online" when search fails | `brain/search.mjs` saved-notes fallback (`NOT A LIVE SEARCH`) | No paid search key today, so this path runs often |
| Rules extractor, 7 languages | `prototype/src/lib/extract.ts` and `harness/JOURNAL.md` | |
| Model: Claude Sonnet 5.5 | `cc/claude-sonnet-5-5`, through the 9Router relay on the team laptop | |
| Interrupt by tap | `prototype/src/lib/call.ts` (`BargeIn`) | On phones, interrupting is tap-only. Voice barge-in is off there because of echo |
| Red team 33/33 | `harness/JOURNAL.md` line 112, 30 Nov | Run on the chat agent. Not re-run on the call path |

## Measured (slide 5)

| Number | Source | Caveat |
|---|---|---|
| Dev 13/2/0 | `harness/reports/call_dev_r12.md` (5 Dec) | 15 calls; we tuned on this set |
| Dev 12/2/1 | `harness/reports/call_dev_r13.md` (5 Dec) | The wrong one was a home-network stall (`harness/JOURNAL.md`, 5 Dec night) |
| Held-out 2: 3/1/3 | `harness/reports/call_heldout2_r1.md` | 7 calls, run once. Spent |
| Held-out 3: 7/1/0 | `harness/reports/call_heldout3_r1.md` | 8 calls, run once after the fixes. Spent. The 1 degrade was the Axis call ("access bank") |
| First sound 3.7 s median, p90 5.2 s | `node harness/call_profile.mjs harness/reports/call_dev_r13.json` (n=17) | Laptop with in-page Whisper speech recognition (Whisper alone takes about 2.3 s). The phone's Chrome recogniser was not measured. The first sound is the short "Okay."/"Achha." |
| Answer audio 7.6 s median | Same, "end of speech -> answer audio" (n=5) | Small sample |
| Before the "Okay." change: 5.3 s median | `harness/JOURNAL.md`, 5 Dec night | Same set, before the change |
| Long-pause set 9/9 | `harness/reports/call_longpause_r1.md` | **Don't put this on a slide.** It passed only on the laptop path. On the phone, a pause of more than 1.8 s after a statement ends the turn |
| App tests 278/278, brain tests 47/47 | `npx vitest run` in `prototype/`; `node --test brain/*.test.mjs` (5 Dec) | |

## Limits (slide 7)

| Claim | Source |
|---|---|
| Agent on the team laptop behind a Tailscale Funnel | `brain/server.mjs`, `brain/start-brain.ps1`, `docs/FINALE-READINESS.md` risk 1 |
| Phone ends the turn after about 1.8–2.2 s of pause | `STATEMENT_PAUSE_MS` 1800, ceiling 2200 (`prototype/src/lib/useListen.ts`) |
| Home-network stall: 1 fetch in 6, 10–19 s | `docs/FINALE-READINESS.md` risk 1; `harness/idle_probe.mjs` |
| Synthetic test voices | `harness/call_cases.json` (Microsoft neural voices) |

## Cost (judge Q&A)

| Number | Source | Caveat |
|---|---|---|
| Model is Claude Sonnet 5.5 | `BRAIN_MODEL=cc/claude-sonnet-5-5` in `%USERPROFILE%\.turant-brain.env` (checked 5 Dec), which is also the default in `brain/server.mjs` line 23. It runs through 9Router on the team laptop | During the demo, calls are covered by a flat paid Claude subscription. At scale, cost follows the API list price below |
| Sonnet 5.5: $2 per million input tokens, $10 per million output, $0.10 per million for cache hits | https://platform.claude.com/docs/en/about-claude/pricing, fetched 5 Dec 2026 | List price, in USD |
| Haiku 5.5: $0.10 per million input tokens, $0.50 per million output (prompts under 100k tokens) | Same page, 5 Dec 2026 | Haiku has not been tested with Turant |
| Tool use adds 286 system tokens per call on Sonnet 5.5 | Same page, "Tool use pricing" | |

The same page, 5 Dec 2026, quoted row for row (columns: Model | Base input tokens | 5m cache writes | 1h cache writes | Cache hits and refreshes | Output tokens):

```
| Claude Sonnet 5.5 | $2 / MTok | $2.50 / MTok | $4 / MTok | $0.10 / MTok<sup>2</sup> | $10 / MTok |
| Claude Haiku 5.5 (for prompts up to 100,000 tokens) | $0.10 / MTok | $0.125 / MTok | $0.20 / MTok | $0.01 / MTok | $0.50 / MTok |
```

Footnote 2 on that page: "Cache hits and refreshes on Claude Opus 5.5 and Claude Sonnet 5.5 are priced at 0.05x the base input price." So a cache hit costs 5% of the base price, which is where "about 95% cheaper" comes from. Haiku 5.5 vs Sonnet 5.5: $0.10 vs $2 for input and $0.50 vs $10 for output, so 20× on both.

| Fixed prompt plus tools: about 2,500 tokens per model call | System prompt (7,236 chars) plus tool definitions (2,948 chars), divided by 4 (5 Dec) | Rough estimate. History adds up to 16,000 chars (about 4,000 tokens) |
| Reply cap 700 tokens; up to 3 tool rounds per turn | `brain/brain.mjs` `LIMITS` | |
| ₹ conversions at ₹88 per $ | Assumption | |
| About ₹1–2.5 per turn and about ₹10 per 6-turn call on Sonnet 5.5 | Worked out in `JUDGE_QA.md` (cost question) from the rows above | An estimate: per-call token usage was not logged |
