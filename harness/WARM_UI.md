# Lane W Android UI

The Android WebView opens the mobile home at `/report`. The desktop Home shortcut opens the same view at `/report?view=home`. Existing guided, chat, mission and version links retain their entry points.

| Reference | Working screen |
| --- | --- |
| A01 Home | Five category shortcuts carry a topic into intake. Recent cards use reports saved on the phone and disappear on an empty phone. The first-hour banner opens the 1930 dialer on tap. |
| A02 Listening | The guided report shows its microphone level, live transcript, stop control and typing fallback. Selected topics guide the opening question. The facts in the complaint come from the person's report. |
| A03 Block now | The single-debit step uses the bank directory, source date and case-specific script. The person confirms the outcome separately from opening the dialer. |
| A04 Recovery plan | The five rows and progress segments use the saved step states. Each row opens its working recovery step. The four agents retain their existing review controls. Older reports open their existing case panel and checklist. |
| A05 Complaint preview | The document screen shows confirmed fields, a version-guarded UTR copy button, the written complaint and the official portal link. |
| A06 Cases | The library reads local reports newest first and distinguishes draft, ready, open and completed records. |
| A07 Case detail | A case card opens its own amount, available payment identifiers, recorded outcomes, timeline and next action. Drafts resume intake. Confirmed cases link to their plan and complaint. |
| A08 Sign-in | The existing email and password form supports sign-in and account creation. Guests can continue directly to Home. |
| A09 Profile | Personal details, bank, language and voice settings use the real profile. Export, sign-out and deletion retain the existing controls. The avatar uses the account holder's initial. |

## Motion and scope

The illustrated home hero enters once per visit. Buttons and cards scale on press. Steps and chat replies slide into view, progress fills across the bar, and completed rows reveal a check. The raised microphone breathes while idle. Reduced motion disables transitions, decorative animation and the moving waveform while retaining the written listening state.

The five navigation items are Home, My cases, Speak, Call 1930 and Profile. The design uses the original artwork and the three font families already hosted by the app. No package or lockfile changes were needed. Mock-only search, alerts, case filters, OTP sign-in and proposed consent settings were omitted.

## Verification

- TypeScript passed with `npx tsc --noEmit -p .`. Vitest passed **574 tests in 53 files**, including four new home, routing and reduced-motion tests. The Vite production build passed with a bundle-size advisory.
- [All 20 Chromium screenshots](./warm-shots/) cover A01–A09 at 412 × 915 and 360 × 800, plus Home and Recovery plan at 1280 × 800. The filenames include the reference ID, screen and viewport. Both mobile sizes were compared with the approved PNGs.
- The rendered UI audit returned zero target-size, text-contrast or navigation-overlap findings. All 20 viewports passed the horizontal overflow check. Dark ember on cream measures 5.26∶1 and light ember on espresso measures 7.91∶1.
- [The browser check](./warm_ui.py) exercised all five topics, microphone denial followed by typed intake, explicit bank-block confirmation, case navigation, UTR copying with leading zeroes, and account sign-in, sign-out and profile persistence. It also checked the idle microphone animation with reduced motion on and off.
- The screenshots use the built-in fictional voice example and two review-board cases seeded only in the disposable browser's local store. Account checks used the local in-memory account service. The dev server ran on 5477 with the brain unavailable. Chromium used the static assistant fallback. Physical Android audio capture, WebGL rendering and dialer handoff were outside this browser run.
