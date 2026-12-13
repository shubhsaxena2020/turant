# Turant finale deck review

The live demo can prove a specific claim. A person describes one unfamiliar debit, checks what Turant heard, and takes the same details into a call script and a complaint draft. A completed bank block, a filed complaint and recovered money would each require evidence from outside the app. The revised nine-slide pitch follows the part the jury can see.

## 1. Opening

**Keep.** The illustrated speaker and the question “Lost money to a scam?” put a person and a decision on screen before any architecture.

**Change.** The original promise that Turant “blocks, reports and chases” a debit went beyond the demo. The cover now promises a call script and a complaint the person can check. One visible app address is easier to catch from the audience. The repository address remains in the notes.

## 2. First user and market

**Keep.** The debit-alert illustration and the Ministry of Home Affairs figures establish urgency and scale. The reported senior share gives the team a reason to start with older users.

**Change.** The national loss and complaint count were squeezed beneath a time bar whose length implied a measured recovery window. The 16–18 minute registration figure came from Bihar, and the description of the portal as English-only went beyond the evidence. The new layout leads with one older UPI user, then gives the national financial-fraud total its own space and year. The loss figure covers all financial-fraud complaints, including fraud outside UPI. [Repository fact sheet](../../research/facts.md)

## 3. Public evidence

**Keep.** The LocalCircles finding and Jane’s account each answer a concrete question. The survey captures whether affected families complained. The interview describes one person’s experience after reporting.

**Change.** Three rings invited a false comparison among families, complaints and helpline calls. In particular, repeated calls can concern the same case. One large ring now identifies the surveyed group and the three-year recall period. The adjacent panel preserves the existing quote and identifies Jane’s digital-arrest case and its publisher. This is public evidence. The team’s own interviews are planned for the pilot. [LocalCircles survey](https://www.localcircles.com/a/press/page/upi-fraud-complaint) · [The Quint interview](https://www.thequint.com/amp/story/news/digital-arrest-victims-lost-crores-left-to-fend-for-themselves)

## 4. Competitive edge

**Keep.** The original comparison identified a valuable feature. Once a person corrects a payment detail, Turant can use the current case in the next script or letter.

**Change.** Red crosses beside the bank, 1930 and the portal made the official destinations look like failed competitors. The diagram now runs from one checked account to the handoffs a person needs. A Hindi description with an English bank name gives the audience a concrete reason to use voice. The comparison with chat rests on a demonstrable difference: an editable case that carries corrections forward. [Single-debit flow](../../prototype/src/components/SingleDebitPanel.tsx) · [Case revisions](../../prototype/src/lib/case.ts)

## 5. Interface design and live demo

**Keep.** Use the supplied mockups and retain the explicit statement “Design mockups, not the shipped app.” The live product takes over immediately after this slide.

**Change.** Four full phones shrank the controls that matter for UI/UX judging. Three enlarged, unretouched excerpts make three decisions legible: compare the transcript with the extracted fields, inspect the bank number and its checked date, and review a reference with leading zeros. The first crop was adjusted after rendering so the complete amount, bank and time chips are visible. The notes cue the fresh fictional phone case, the separate fictional laptop receipt and a return to slide 6. Android SMS selection has emulator evidence and is outside this live demonstration. [Mockup review](mockups/REVIEW.md) · [Demo sequence and fallbacks](../finale/DEMO_SCRIPT.md)

## 6. Technical depth

**Keep.** Pair an engineering diagram with measured evidence. The jury should be able to trace a spoken account to something the caller can hear and correct.

**Change.** “Own speech-to-text” blurred running Whisper with building it. Six narrow boxes also gave simulated communications the visual status of live functionality. Four larger stages show the model dependencies, Turant’s extraction rules, revision handling on the phone and spoken readback. The frozen synthetic benchmark has its denominator on screen. In-page models produced fully correct fields on 72% of 174 runs over 42 new sentences in seven languages. Real-phone performance remains open. The suite counts are the supplied finale figures, **545 app tests (vitest)** and **100 brain tests**. They are separate from the benchmark. [Extraction rules](../../prototype/src/lib/extract.ts) · [Frozen evaluation](../../harness/JOURNAL.md) · [Separate browser benchmark](../../harness/SCORECARD.md)

## 7. Adoption

**Keep.** A district cyber cell or 1930 centre is a plausible place to test a trusted referral, and an older person’s own phone is the relevant test device.

**Change.** The national funnel converted complaints into unique people and a hypothetical 10% share into a prominent annual volume. A juror could easily remember it as traction. The new focal number, 30–50, is the existing recruitment target. Each participant would attempt one supervised report if a host agrees. Completion, time to a checked report and presence of a transaction reference are observable measures. The team has yet to secure a distribution partner or measure uptake. [Pilot assumptions](../finale/QA_PREP.md)

## 8. Risks and fallbacks

**Keep.** Operational failures and unresolved questions both deserve stage time under the jury rubric.

**Change.** Six small cards and a promise that a person is “never stuck” obscured the actual fallbacks. Each row now pairs a failure with a user action. A loaded guided flow handles an unavailable assistant. Typing handles a missed utterance. A correction updates the draft. A visible script supports manual dialing. A person can share the reviewed letter independently. The slide explicitly names the local email outbox, call simulator and practice-portal preview. The open questions are real-phone accuracy, cost per completed case and bank response time. The notes also cover consent, portal changes and the proposed paid-usage cap. [Demo failure paths](../finale/DEMO_SCRIPT.md) · [Product boundaries](../finale/QA_PREP.md)

## 9. Pilot ask

**Keep.** The original deck asked for an introduction to a district cyber cell or 1930 centre and for bank-dispute expertise. A juror can act on that request.

**Change.** The original heading implied the pilot would recover money, while the timeline presented external approvals as scheduled deliverables. The introduction is now the headline. The proposed timeline ends with reviewing completion, missing references and time to a checked report. The application and store dependencies stay in the notes. Leave the request projected during questions.

## Stage handoff and checks

Use slide 5 to identify the proposed interface, then switch to the phone. Open the 1930 dialer and press Back. Identify the laptop receipt as a separate fictional case. Resume on slide 6. The older demo script refers to a twelve-slide deck, so use its button sequence and the slide cues in this version’s notes.

The rebuilt PowerPoint passed the requested Office validator. All nine slides have speaker notes. All nine original PNGs and all nine final LibreOffice/pypdfium2 renders were visually inspected. This review covered the deck and its evidence; the live phone demonstration still needs its on-site microphone check.
