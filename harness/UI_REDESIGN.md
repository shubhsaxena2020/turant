# Turant mobile UI redesign

Branch `ui` · 13 December 2026 · round-four baseline `84d9e3c3`

The reporting flow now opens with the next action in view. On the Redmi-sized chat screen, the header ends at 57 CSS pixels, “Talk to Turant” starts at 148, and “Call Turant” starts at 186. The header, scrolling page and persistent shortcuts occupy separate rows. The screenshots below show the actual welcome, chat and bank-blocking views before and after.

[![Redmi comparison of the welcome, chat and Block now screens](ui-shots/redmi-comparison.jpg)](ui-shots/redmi-comparison.jpg)

## Design choices

| Element | Treatment and purpose |
| --- | --- |
| Reading surface | Warm paper `#FBFAF6`, white cards, ink `#173337`, secondary text `#526966`. Short sections and restrained borders separate instructions from supporting detail. |
| Current action | Teal `#075E5B` identifies the main button. Deep teal `#104E50` carries the current instruction. Pale green `#E8F2EB` groups supporting controls. Amber `#FFCF76` makes the persistent 1930 shortcut easy to find. Buttons include text alongside their icons. |
| Typography | Self-hosted Archivo for instructions and controls, EB Garamond for the welcome accent and longer documents, system fallback for Indic scripts. Body copy starts at 16 CSS pixels and primary button text at 18. Step labels and captions use a smaller scale. The existing Aa control enlarges the reading column. |
| Identity and numbers | An original waveform mark identifies Turant in the header and favicon. The existing Turant character remains accessible. Amounts use Indian digit grouping, bank numbers retain their dial destinations, and the evidence list displays 12-digit UTRs in groups of four. |
| Navigation and feedback | Report, My cases and Call 1930 stay within thumb reach. The report opens with a speaking-language control, a microphone action and a typing alternative. Scripts, optional proof and saved outcomes expand on demand. Opening a different recovery step brings its instruction back into view. Short transform and opacity transitions highlight state changes and respect reduced motion. |

Shared styles cover the form, sheet, history and document screens. The new presentation rules live in [theme.css](../prototype/src/theme.css), the mobile shell in [shell.css](../prototype/src/shell.css) and the base controls in [index.css](../prototype/src/index.css). Changes in the shared single-debit and mission components are presentational. The existing language picker receives its styling through the shared sheet.

## Screenshots and coverage

Each linked folder contains full-resolution viewport captures. Screenshots of long pages scroll to the named control or document. The four baseline folders each contain **32** captures. The four redesigned folders each contain **46**, for **312 PNGs** in total. Every PNG was decoded and checked against its directory dimensions.

| Viewport in CSS pixels | Round-four baseline | Redesigned |
| --- | --- | --- |
| 360 × 640, small phone | [Before](ui-shots/before/360x640/) | [After](ui-shots/after/360x640/) |
| 393 × 786, Redmi Note 5 Pro dimensions | [Before](ui-shots/before/393x786/) | [After](ui-shots/after/393x786/) |
| 390 × 844, iPhone 14 dimensions, 47 px top and 34 px bottom insets | [Before](ui-shots/before/390x844/) | [After](ui-shots/after/390x844/) |
| 412 × 915, large phone | [Before](ui-shots/before/412x915/) | [After](ui-shots/after/412x915/) |

The following names are the exact PNG stems in each redesigned folder. The last column identifies additional states captured during verification.

| Journey or screen | Before and after | Additional after captures |
| --- | --- | --- |
| Welcome, navigation and account | `welcome`, `home`, `sign-in`, `sign-up`, `profile`, `voice-settings` | `navigation`, `limited-browser` |
| Guided intake and speaking language | `talk`, `language`, `typing` | `guided-question` |
| Conversation and voice call | `chat`, `call` | `chat-reply`, `call-settings` |
| Single-debit recovery | `block`, `call-1930-script`, `portal-guide`, `bank-letter`, `follow-up` | `block-confirmation` |
| Check details, edit, finish and read complaint | `check`, `edit-detail`, `keypad`, `done`, `document`, `complaint-letter` | `bank-choices` |
| Case history and missing routes | `history`, `history-empty`, `missing-case`, `missing-page` | |
| Mission, trail and evidence review | `mission`, `trail`, `evidence` | `evidence-csv`, `evidence-manual`, `evidence-image`, `receipt-preview`, `evidence-sms` |
| Communications, portal guide and filing packet | `communications`, `portal-autopilot`, `filing-packet` | `communications-practice`, `filing-hindi` |

## Layout and accessibility checks

The screenshot harness uses touch-enabled Chromium. It sets the iPhone safe-area values through the browser emulation protocol. The viewport includes the reserved top and bottom space. Reduced motion and the shipped static portrait keep the captures repeatable. Every layout was also checked at 320 px with the app's text scale enlarged to 125%.

| Viewport | Header bottom | Chat heading top | Call button top |
| --- | ---: | ---: | ---: |
| 360 × 640 | 57 | 144 | 182 |
| 393 × 786 | 57 | 148 | 186 |
| 390 × 844 with insets | 104 | 195 | 233 |
| 412 × 915 | 57 | 148 | 186 |
| 320 × 640 with enlarged text | 83.4 | 170 | 217 |

Positions are CSS pixels from the top. The heading and button both passed center-point visibility checks. After scrolling 180 px, the header still received the hit at its lower edge. The center scrollport stayed between the header and bottom navigation. Focusing the type-in field in a 393 × 390 keyboard-sized viewport kept the field inside that scrollport.

Across the 45 full-app states and five tested layouts, the audit checked **11,345 rendered text-node instances**. The lowest measured text/background contrast was **5.13:1**. Enabled controls passed the **48 × 48 px** target check, using the associated label for checkboxes and radios. No tested scrollport or sheet had horizontal overflow. The limited-browser contact page passed separately at **5.63:1**. Computed color checks cover text over CSS background colors, including alpha blending. The screenshots were also visually reviewed for wrapping, clipping, contrast and collisions. Native controls, assistive technology and physical displays need device testing.

## Offline and fixture verification

- With the assistant unavailable, typing **“I lost ₹25,000 from SBI”** opened **Block now**, showed the SBI contact and amount, and offered the 1930 script. Choosing **Blocked**, confirming, and reloading preserved the completed step in the saved case.
- The brief's exact example **“I lost 25,000 from SBI”** opened the existing guided question **“When did it happen?”**. Both the no-currency-marker result and the direct blocking result came from the actual intake flow.
- The chat, call and voice settings screens used a local service-availability response. A scripted chat reply exercised both sides of a conversation. Account screens used a fictional profile. Mission, document and history screens used locally persisted fixture cases. The SMS chooser used a simulated Android bridge, and the receipt preview used a generated PNG.
- The communications screenshot used a simulated provider status. Calls, microphone capture, native SMS permissions, message delivery, filing and live account authentication were outside these browser checks. No live report was submitted.

## Compatibility and remaining limits

The shell specifies `100vh` followed by `100dvh`, reserves all four safe-area insets, and uses normal grid rows and native scrolling. The keyboard layout uses the visual viewport where available. Core layouts use grid gutters or margins and provide fallback wrapping and spacing. The viewport allows zoom and includes `viewport-fit=cover`. Browser chrome and the manifest use the new paper color.

Vite targets Chrome 69 and Safari 14 JavaScript syntax and Chrome 69 and Safari 12 CSS. The bundled speech dependency includes BigInt literals, which set the Safari build floor. A separate Playwright WebKit run loaded the **production bundle**, completed the typed SBI intake, opened and dismissed navigation, and passed the width check.

**Stock Chrome 69 remains limited to emergency contacts.** Existing application code requires newer platform APIs, including `Object.fromEntries` at startup and `structuredClone` in case handling. Removing `Object.fromEntries` from the browser reproduced the production startup failure. The initial HTML now gives instructions to contact the bank, a working `tel:1930` link and the national cybercrime portal, plus guidance to use an updated browser for the guided report. The harness verified both link destinations. Full legacy-runtime support would require work beyond the visual layer.

Mobile captures are emulations. The four-size Chromium run and the production WebKit smoke test did not exercise a physical Redmi or iPhone, native keyboards, live calls or hardware frame pacing. The production build still reports size warnings for the main, 3D scene and speech bundles.

## Build and tests

| Check | Result |
| --- | --- |
| Baseline default Vitest run | **531/532**. The account test `limits signups and signins independently per IP` exceeded the default 5-second timeout. It also timed out in isolation before the redesign. |
| Redesigned default Vitest run | **531/532** with the same account-test timeout, including a repeat after the browser and dev server were closed. |
| Redesigned full suite with a 15-second test timeout and serial files | **532/532** across **44 files**. The account test passed in 7.26 seconds. |
| TypeScript | `npx --no-install tsc --noEmit` completed with zero errors. |
| Production build | `npx --no-install vite build` completed successfully. |
| Browser checks | Chromium screenshot, contrast, target size, overflow, header and persistence checks passed. The production WebKit flow and limited-browser contact check passed. |

### Reproduce locally

From `prototype`, use the checkout's installed dependencies.

```powershell
npx --no-install tsc --noEmit
npx --no-install vitest run
npx --no-install vitest run --testTimeout 15000 --no-file-parallelism
npx --no-install vite build
npx --no-install vite --host 127.0.0.1 --port 5416 --strictPort
```

With the local server running, use a second shell at the repository root. These commands use the installed Python Playwright and its Chromium and WebKit engines. Run each browser command in sequence. The harness intercepts service requests locally and blocks external HTTP traffic. The baseline captures came from the baseline capture commit `fcedfdd3` with `python harness/ui_shots.py before`.

```powershell
python harness/ui_shots.py after
python harness/ui_shots.py legacy
python harness/ui_shots.py webkit
```
