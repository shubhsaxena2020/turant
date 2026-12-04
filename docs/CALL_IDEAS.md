# Call Turant: feature ideas

For Shubh and Sugandhi, as candidates for the finale and after. "Built" means it works on the `next` branch today. Everything else is an idea, with what it would take.

## Built (Dec 2026, `next`)

- **Hands-free voice call.** One tap starts it. Turant starts speaking its first sentence while the rest of the reply is still being written, then listens again on its own.
- **Barge-in.** Talk over Turant, or tap the bar, and it stops and listens.
- **Tools on the call:**
  - web search;
  - deep research: three searches at once, top pages read, one short spoken answer with sources;
  - a bank's official fraud number, taken only from the bank's own website;
  - the 1930 call script, the golden-hour next steps, and a message to warn family, shown on screen with a copy button.
- **Report while you talk.** The complaint fills in while you talk; "Check complaint" opens it.

## Ideas judges would likely enjoy

1. **Is this caller real? (live caller-ID check)**
   - "Someone from 98xxxxxx says he is from SBI." Turant answers within seconds: banks call only from published numbers, never ask for an OTP or an app install; hang up and call the number on your card.
   - Turant then offers to report the number on Sanchar Saathi Chakshu.
   - Needs: a `check_caller` tool that matches the number against each bank's published official calling numbers (SBI publishes two). No external database needed.

2. **Stay on the line while you call 1930.**
   - The person calls 1930 on their phone with the speaker on. Turant shows the call script one line at a time ("say this next"), large on screen.
   - It listens for the acknowledgement number the operator reads out and saves it to the complaint.
   - Needs: a script "teleprompter" view and a number-capture turn. Privacy: say clearly that Turant is listening, and stop listening at "End call".

3. **Shareable call summary.**
   - At "End call": a one-page summary of what happened, what Turant told you to do, what is done and what is left, plus the complaint text.
   - Sent through the phone's share sheet (WhatsApp, SMS), or saved as a PDF.
   - Needs: the share sheet (`navigator.share`) and the existing letter renderer. About half a day.

4. **Golden-hour timer.**
   - Once the time of loss is known, a quiet "42 minutes since the debit" on screen and in Turant's words. Getting money held in time is the whole point of 1930.
   - Needs: the time field (already extracted) and one line of UI.

5. **Scam check by voice.** "Read me the message you got" or "describe the call". Turant names the scam pattern and says what to do. Works before any money is lost, which is the prevention story.

6. **Elder mode.** Slower speech, bigger text, every number read back digit by digit and confirmed ("nine eight seven, six five four..."). One switch, remembered on the phone.

7. **Three-day follow-up.** Under RBI rules, reporting within three working days limits the customer's loss. Turant offers a calendar reminder (an .ics file) for the written complaint to the bank, with the letter attached.

8. **Language switching mid-call.** The person starts in Hindi and switches to English; Turant follows. The model already replies in the person's language; the speech recogniser needs to follow too (re-detect the language after each turn).

## Not doing (and why)

- **Calling 1930 or the bank automatically.** No public API, and a bot placing calls to a helpline is the wrong thing to build. The person stays in control.
- **Recording the scammer's call.** Recording laws and consent vary; Turant gives advice about the call, it does not record it.
