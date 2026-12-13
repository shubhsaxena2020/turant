# Turant · jury Q&A

**Who is your first user?**  
An older UPI user who has just spotted one unfamiliar debit and can explain what happened in Hindi or Hinglish. Their immediate job is to reach the bank and 1930 with the amount, time and whatever transaction evidence they have.

**What evidence do you have that they need this?**  
In 2025, senior citizens accounted for about 4% of financial-fraud complaints and about 18% of reported losses. Those figures establish the stakes. We have no verified interview findings to present yet and want to observe how people report a debit on their own phones.

**What did you build yourselves?**  
We built the multilingual extraction rules, the single-debit reporting sequence, and the on-device case that carries a correction into the next letter. We also built the evidence review, money-trail checks and confirmation steps for external actions. Whisper supplies transcription and the language model handles conversation.

**What if the voice or AI service fails?**  
If the assistant drops, the guided flow can continue on the phone after the app has loaded. If speech recognition fails, Turant tries in-page Whisper when its model is cached or can download. If it cannot load or the mic is unavailable, the person can type or tap.

**Why voice, and why Hinglish?**  
A caller can say the bank name in English and describe the loss in Hindi in the same sentence. Turant reads back what it captured and shows the fields to correct, so a person can prepare the complaint without first composing a formal written account.

**Who are the alternatives, and why would someone switch?**  
The bank, 1930 and cybercrime.gov.in are the places people report today, and they remain the destinations. Turant lets a person take the same checked details to each one. A generic chatbot can suggest what to do, while Turant can show the source of a bank contact and turn a reviewed debit into the letter.

**What is live, and what is simulated?**  
The reporting flow prepares the complaint, offers the bank and 1930 dialer handoffs, and can show a receipt-backed money trail. Android SMS selection has emulator evidence using a fictional alert. Email uses a local outbox, the phone agent uses an IVR simulator, and the practice portal stops at preview without submitting.

**Did you block funds, call a bank or file a real report?**  
The phone opens a dialer and leaves the call decision to the person. A bank must confirm any block, and the official channel issues the acknowledgment. Our demo shows preparation and handoff without claiming a bank call, a filing or a recovery.

**What leaves the device, and who gives consent?**  
The case and complaint draft live on the device. Online conversation sends words to the assistant server, and some recognition paths process audio off-device. The person reviews the exact identifiers before a public lookup and the recipient and contents before a communications action.

**What about SMS access, OTPs and captchas?**  
Android explains inbox access before requesting permission, filters alerts locally and lets the person select one or paste an alert instead. The assistant never needs an OTP or PIN in chat. In portal practice the person handles login challenges in the dedicated controls and the simulator stops at preview.

**What does a case cost?**  
We haven’t measured an all-in cost per completed case. The guided path avoids a paid model call, while online conversation and future carrier calls add variable cost. In a pilot we would log provider usage per completed report and cap paid calls while keeping guided reporting available.

**How accurate is it?**  
On our frozen third blind set of 42 new sentences across seven languages, the in-page models produced fully correct reports in 72% of runs and server Whisper large-v3 in 65%. “Fully correct” means every field was right with nothing invented. These were synthetic voices, and real callers in noisy rooms still need testing.

**Why trust the contact details and the complaint?**  
Bank contacts carry an official source and a checked date, and the guided path works from a cached app. The person can inspect the source evidence, correct the case and review the draft before sharing. A saved correction prevents copying a superseded letter.

**Can you tell where the money actually went?**  
A UPI handle can identify the payment route. We name a beneficiary bank only when the evidence supports it, and otherwise the letter asks the bank to trace the payment. Public search mentions remain unverified allegations.

**What is hard to copy?**  
The work is in maintaining a dated bank directory, testing multilingual payment details, and keeping corrections consistent across scripts and letters. Distribution through trusted helpline or bank staff could also matter, but we have no signed distribution partner.

**How many people do you expect to adopt it?**  
Our starting estimate is 30–50 supervised trial reports if a district cyber cell helps recruit the proposed 30–50 participants and each attempts one case. That is a conditional pilot volume with no observed uptake yet. We would measure completed reports and missing transaction references before estimating wider adoption.

**What do the tests establish?**  
The current project counts are 92 brain tests and 532 app tests. The fast-path checks start at the recognition callback, and the Android evidence comes from an emulator. Those checks exercise case behavior and leave real-phone recognition and delivery to a bank unverified.

**What do you still not know?**  
We need real-user evidence on completion under stress, performance across accents and phones, and whether a partner can sustain a referral channel. Long stories can mix details across payments, so we start with a single debit and ask people to review ambiguous payments separately. The pilot should also measure cost and whether preparing a report actually shortens the handoff.

**What are you asking for?**  
An introduction to a district cyber cell or a 1930 supervisor willing to host a supervised, opt-in trial. We would measure time to a checked report, completion and whether the bank transaction reference is present, then review the findings with the partner.
