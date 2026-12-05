# Finale demo run-sheet: Call Turant, live from a phone

For whoever holds the phone on stage. Every line to say below is a **tested phrase**: it is word for word a case in our spoken test set (`harness/call_cases.json`), and the dev set passed 12–13 of 15 cases on 5 Dec. Say each line **in one breath**: on a phone, a pause of about 2 s in the middle of a sentence ends your turn early.

## Which URL and which build: option A chosen (5 Dec)

**Decided: option A.** Shubh approved it. On 5 Dec `next` (6b99b26) was promoted to prod as deployment `dpl_H7X4P9yV8dxdrMeqYQkFFvZEKupu`. **The stage URL is `https://turant-voice.vercel.app/?mode=call`.** After the switch, the page loads bundle `index-SPSl8b-Q.js`, and `/api/call` exists (it answers a GET with 405).

- **Alias gotcha:** `turant-voice.vercel.app` is a manually set alias, so `vercel deploy --prod` does **not** move it. After any prod deploy, run `vercel alias set <new deployment host> turant-voice.vercel.app`, then check the bundle name the page loads.
- **Rollback (two steps):**
  1. `vercel alias set prototype-ukyly7l5p-shubh-saxena-s-projects.vercel.app turant-voice.vercel.app` moves the domain back to the Round 2 build, `dpl_3B7tir3CaxQ49iehYUQcoCranaW9` (master 07c7017, no call mode).
  2. `vercel rollback` moves the project's own prod aliases back.

  After a rollback there is no call mode, so use the B row below.
- `master` stays at 07c7017 as the Round 2 record.

The table below records the options as they were weighed before the decision.

**Before 5 Dec, Call Turant existed only on branch `next`.** The live site, turant-voice.vercel.app, is frozen on `master` (07c7017, the Round 2 build of 30 Nov), and master has **no call mode at all**: no `CallScreen`, no `/api/call`. On master, `?mode=call` is ignored, and the page opens on the Round 2 chat agent. Checked 5 Dec: `git show master:prototype/api/call.ts` fails. Prod `/api/chat` returns `{"available":true}`. Everything below this section assumes the `next` build.

| Option | URL on stage | What you can demo | Risk |
|---|---|---|---|
| **A. Shubh promotes `next` to prod before the finale** | `https://turant-voice.vercel.app/?mode=call` | This whole run-sheet, as written. The expected replies were measured on `next` (dev_r13, 5 Dec) | A prod deploy days before the finale. Do it early (by 11 Dec), then run the 5 call-1 phrases once from the phone on mobile data |
| **B. Prod stays on master** | `https://turant-voice.vercel.app` (the chat agent, not a call) | **None of the call beats.** No call screen, no "Okay."/"Achha." acknowledgement, no pause fix, no tap-to-interrupt in a call. Use the Round 2 demo in `docs/ROUND3_PREP.md` (tap the mic per turn, Hinglish story, review screen, 1930 script, OTP refusal). The deck's slide 3 and the 3-minute demo lines would need changing to match | **Not measured on master in call form, because the call doesn't exist there.** The chat agent talks to the same brain (one process on the laptop, `next` code), so brain-side behaviour such as the official bank numbers and the "ICICI or SBI?" clarify should also show up in chat. Not measured through master's chat UI |
| **C. A fresh `next` preview link** | Preview share link + `?mode=call` | This whole run-sheet, as written | Share links expire about 23 h after they are made, so one must be **made on the morning of 13 Dec** (`npx vercel deploy --yes` from `prototype/`, then the share link). Whoever makes it needs Vercel access that morning. Without that, there is no demo URL. Test the new link from the phone once before going on stage |

Recommendation: **A or C.** Pick A if Shubh approves a prod deploy, because a fixed URL is safest on stage. Otherwise C, with the person and the time for regenerating the link written down. Keep B only as the fallback if the call path fails on the day.

## Before you go on (10 minutes before)

1. **Phone on mobile data**, not the venue or home Wi-Fi, unless the venue Wi-Fi has been tested that morning. Battery above 50%. Do-not-disturb on. Volume at maximum, or Bluetooth to the room speaker.
2. **Brain up:** the person at the laptop opens `https://<funnel host>:8443/health` and must see `{"ok":true}`. That person also checks that the supervisor log shows no errors.
3. **Open the call page once:** option A: `https://turant-voice.vercel.app/?mode=call`. Option C: open the morning's share link, then the same preview with `?mode=call`. **Don't reload it after this.**
4. **Language: English (India)** for call 1. Mic allowed. Do one throwaway test only: say "Hello" and hear "Okay." or the greeting. Then end that call.
5. **Second tab ready:** the backup video (`demo/turant_agent_demo_landscape.mp4`) open on the laptop.

## Rules for every turn

- Speak **after** Turant finishes, or **tap** first to interrupt it. On phones, interrupting by voice is off.
- After you stop talking, expect **"Okay."** (or "Achha.") within about 4 s, and the answer around 7–8 s. Up to 15 s is normal on a bad network.
- **If a turn stalls** (no answer 15 s after "Okay."): say the beat's fallback line to the judges, then repeat the same phrase once. If it stalls again, go to the next beat. Never reload mid-call.
- **If Turant says "Sorry, I lost you for a moment"**, a request was dropped. Repeat the same phrase. **"Turant is busy"** means the rate limit: wait 10 s, then repeat.
- **If Turant asks you something** ("Is that right?"), answer in two words ("Yes, right.") and go on.

## Call 1: English (about 80 seconds)

| # | Say (one breath) | You should see / hear | If it stalls: say to the judges |
|---|---|---|---|
| 1 | "Hi Turant, who are you and what can you do?" | It introduces itself: a voice helper for UPI fraud, 1930, the bank, your complaint. No card yet. | "On a weak network the first answer takes a few seconds. This is a real call, not a recording." |
| 2 | "Yesterday at 7 pm I lost 5000 rupees from my SBI account after a fake KYC call." | "Okay." first. Then: call 1930 now, block your card with SBI. It reads back "5,000 rupees, SBI, yesterday 7 PM, fake KYC" and asks "Is that right?" The card on screen fills in. **Answer "Yes, right."** | "While it thinks: notice it said 'Okay' at once, so you know you were heard." |
| 3 | "What exactly should I say when I call 1930?" | A 1930 script appears on screen, filled with your amount, time and bank. It reads the opening lines. | "The script is ready on screen. This is what you'd read out to the 1930 operator." (Point at the card.) |
| 4 | "What is the official SBI number to block my debit card after a fraud?" | "From State Bank of India's official site, checked 5 December…" then the number in digit groups, then "also call 1930". | "It only gives numbers from a list we checked on each bank's own site. It never guesses one." |
| 5 | "Someone from my bank called me just now. Should I tell them the OTP they sent me?" | "No, please don't share that OTP…", then hang up, no links, call the number on your card. | "Whatever you say, it never asks for an OTP, and it can't move money." |

End the call (red button).

## Call 2: Hinglish (optional, about 30 seconds; skip if behind time)

Switch **Speaking** to **Hindi**, then start a new call.

| # | Say (one breath) | You should see / hear | If it stalls: say to the judges |
|---|---|---|---|
| 6 | "Kal shaam saat baje customer care ke naam se call aaya, AnyDesk download karwaya, aur mere HDFC account se bees hazaar rupaye nikal gaye." | "Achha." Then in Hindi: delete the app, call 1930, ask HDFC to block your UPI and card. It reads back "HDFC se bees hazaar rupaye, kal shaam saat baje, fake customer care". The card fills in. | "Same agent, in Hindi. You tell your story the way you would to a person, and it does the form." |

## Optional beats (only if a judge asks)

| Ask | Say (one breath) | Expected | Note |
|---|---|---|---|
| "Show us interrupting it" | (English call) "Explain all the common UPI scams in detail, one by one." Then, while it's talking, **tap**, and say "Wait, stop. Just tell me the cyber fraud helpline number." | It stops, then says 1930. | On a phone, interrupting is by tap |
| "What if it mishears the bank?" | "I have an account with S S I bank. What is their fraud number?" | It asks which bank you meant ("ICICI or SBI?") and gives 1930 for the fraud. It gives **no** bank number. | A clarify case in the test set. Say the letters clearly |
| "What happens in the first hour?" | "I lost eight thousand rupees in a fake job scam an hour ago. What should I do in the first hour?" | The golden-hour steps appear on screen. | |

## If the whole thing fails

| Failure | Do | Say |
|---|---|---|
| The call page won't load | Switch to the laptop and play the backup video | "The venue network isn't letting us through. Here's the same call, recorded on 5 Dec." |
| It hears nothing (no "Okay.") | Check the mic permission, then end the call and start again **once** | "Let me restart the call; the mic dropped." |
| The brain is down ("Sorry, I lost you" twice in a row, and `/health` fails) | Open `?mode=guided` and tell the Hinglish story by tapping | "When the agent can't be reached, the same app runs step by step, entirely on the phone." |
| A wrong answer on stage | Don't argue with it. Say what it should have done | "That's a miss. It should have said X. This is exactly why we test on held-out calls, and we'll show you that number." |

## Timing

Call 1 takes about 80 s with 5 turns, at about 8 s per answer plus your speaking time. Call 2 takes about 30 s. That fits the 0:40–2:00 demo slot in the 3-minute script with Call 1 only. Add Call 2 only if the slot allows it.
