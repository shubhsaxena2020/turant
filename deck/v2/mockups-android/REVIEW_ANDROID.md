# Android mockup review

The [review board](board_android.png) shows all nine screens in order. Open [Home](A01-home.html) to follow the fictional UPI debit through the voice report, bank call and recovery plan.

## Design critique

- **Home is the densest screen.** The illustrated voice prompt and white microphone button have the most space. Both case cards remain visible above the first-hour call banner. Fitting five fraud categories across the frame leaves 11.5 px for their labels. This is the main readability tradeoff for a first-time user.
- **The two telephone actions have different jobs.** Home names 1930 on the national helpline banner. Block now gives SBI’s number its own card, with a source link directly below the action. The next question asks what SBI confirmed. This keeps the case record tied to the person’s answer.
- **The case state stays consistent.** Home shows the UPI debit as open. Its recovery plan and case detail identify the 1930 call as outstanding. The completed card debit opens with its own date and status. The UPI payee handle and transaction reference appear only on the UPI record.
- **The form distinguishes preparation from submission.** The complaint preview keeps the UTR readable in groups of four and places the person’s submission responsibility beside the portal link. The account screen labels OTP sign-in as Planned and gives the guest route a full-width target.
- **The raised microphone needs clearance.** The first render crowded the last Profile action. Tighter spacing between settings groups gives the final button a clear boundary above the navigation bar. The final transcript and bank script also use smaller section labels so the spoken words lead.

## Verification

| Check | Result |
| --- | --- |
| Screen exports | Nine HTML files rendered in Playwright Chromium at 412 × 915 CSS px with 2× device scale. Every individual PNG is 824 × 1830 px. |
| Visual inspection | Reviewed every final PNG and the labelled board. All nine default views fit without scrolling, with the status bar, content, bottom controls and gesture bar visible. |
| Geometry | All nine layouts had zero horizontal overflow, zero vertical content overflow and zero intersecting interactive rectangles. Every default interactive target measured at least 48 × 48 CSS px. |
| Text contrast | Compared the rendered glyph locations with matching text-hidden screenshots to measure the background under each label, including photographic areas. The lowest default-view result was 4.97:1 for the unselected Email option on Sign in. |
| Board assembly | The board is 7920 × 2232 px. Pixels inside each of its nine phone frames matched the corresponding source PNG exactly, excluding the rounded board-frame perimeter. |
| Offline loading | All nine default views loaded with networking disabled and zero HTTP resource requests. Fonts, photographs, illustration and SVG icons are embedded. Local screen links resolve to the delivered HTML files. |
| Render settings | Used the repository’s patched Playwright Chromium with D3D11, GPU rasterization, one renderer-process limit and BelowNormal priority. Browser sessions ran sequentially. |

## Interaction checks

- Advanced through all three Home tips, stopped the illustrated voice report and reviewed the extracted amount, bank and time before proceeding to Block now.
- Checked the SBI and 1930 dialer destinations. Opening the bank call action left the case on the bank screen. The unsuccessful-call branch kept the block unconfirmed. Explicit confirmation opened the one-of-five recovery plan.
- Opened the prepared 1930 script, bank dispute draft and complaint preview. Verified that the copy action supplied all 12 UTR digits as `000000000123` and that the portal link targets `https://cybercrime.gov.in/`.
- Searched for UPI, used the case filters and opened both fictional records. The completed card record showed its own payment date and omitted the UPI reference.
- Exercised both phone and email OTP previews. Requesting a demo code left the input empty for manual entry. An incorrect code kept the form open. The sample code opened the profile. Guest entry opened Home.
- Exercised language and voice preferences, the consent preview and typed deletion confirmation. The deletion preview distinguished retaining local cases from selecting their removal.

Speech, permissions, authentication and deletion are illustrated or simulated. The dialer and portal destinations were inspected without placing calls or submitting a complaint. Verification used Chromium’s Android-sized touch viewport. Physical-device dialer behaviour, TalkBack and real-world usability remain untested.
