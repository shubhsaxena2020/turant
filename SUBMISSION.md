# Round 2 submission: what goes in the form

Deadline **Mon 30 Nov 2026, 11:59 pm**. One submission per team, final once verified (a failed link check sends it back to draft).

| Field | Value |
|---|---|
| This build is | An extension of my Round 1 idea |
| Project name | Turant |
| Theme | Public infrastructure and civic services |
| State | (your state) |
| 1 · Code on GitHub | https://github.com/shubhsaxena2020/turant |
| 2 · YouTube demo | (upload **`demo/turant_agent_demo_landscape.mp4`** (2:27, the voice agent) as **Public** (the organisers' emails ask for a public YouTube link), paste the youtu.be link) |
| 3 · Pitch deck (PDF) | `deck/Turant-pitch-deck.pdf` (0.4 MB, 15 pages) |
| 4 · Live link | https://turant-voice.vercel.app |

Tick all four boxes only after checking them:
- [ ] The GitHub repo is public and starts with `docker compose up` (checked strictly on 28 Nov: fresh anonymous GitHub clone, empty build cache, exactly `docker compose up`, ready in 164 s with all three self-hosted speech models; the build also finishes with the model host down or on a throttled, flaky connection. Details in the brief at the top of `harness/JOURNAL.md`).
- [ ] The YouTube video is **Public** (the 27 and 29 Nov emails say "public YouTube link"), and at most 3 minutes (ours is 2:27).
- [ ] The deck is a PDF.
- [ ] The build instructions were read and followed.

## YouTube upload text

**Title:** Turant: a voice agent that helps UPI fraud victims report in the golden hour (Build for Bharat 2026)

**Description:**

> Turant is a voice agent for UPI fraud victims: you talk to it like a helper on a call, in your own language. Here, a caller speaks Hindi. The agent tells her what to do first (call 1930, block the account), fills in her complaint as she talks (amount, time, type of scam, bank), asks only for what is missing, reads the details back, and when she says yes, opens the complaint: a script for the 1930 helpline plus the complaint text for cybercrime.gov.in. It also answers general questions and searches the web; it never asks for an OTP or PIN and cannot move money.
>
> In this demo a real recorded Hindi voice is fed to the browser as the microphone. The app transcribes it on the device with an in-page Whisper model; the details are read by rules that work in 7 Indian languages, and the AI (Claude) only talks and restates. If the AI is unreachable, the same app falls back to a guided flow that runs fully on the phone.
>
> Live: https://turant-voice.vercel.app
> Code: https://github.com/shubhsaxena2020/turant
> Build for Bharat 2026 (Scaler × Wispr Flow), Round 2. Theme: Public infrastructure and civic services.

## Before submitting
1. Open the live link on a phone and on a laptop: it should open on the agent ("Talk to Turant"). Tap the microphone and talk once; then open https://turant-voice.vercel.app/?mode=guided and tap "No mic? See a sample".
2. Make sure the repo's README opens with the live link and `docker compose up`.
3. Keep everything public and working until results on 2 Dec. The repo must stay public until Round 3 ends if we are shortlisted.
