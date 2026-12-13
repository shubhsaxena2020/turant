# Turant mobile · First open, accounts and cases

Start with the two-row board for the visual review. Open Welcome to try the first-run path, or open the signed-in home to resume the fictional SBI case. [Review board](board2.png) · [Welcome](08-welcome.html) · [Signed-in home](14-main.html)

The four screens in the first row cover first open. The five screens in the second row cover accounts and case management. All nine use Lane M’s paper, ink and teal palette, embedded fonts, Turant artwork, status bar, header and bottom shortcuts. Amber identifies the 1930 helpline. [Design system](DESIGN.md) · [Component sheet](00-design-system.html)

## Screen review

| Screen | Change from the earlier app and reason | Try it |
| --- | --- | --- |
| [08 · Welcome](08-welcome.html) | The companion shares a panel with the purpose of the app. Start sits beside the explanation that reporting needs no account. The earlier full-width portrait occupied its own row before the prompt. | Start opens the guide. Sign in opens the account form. |
| [09 · Speak in your own words](09-guide-1.html) | The earlier Speak preview becomes an example someone can say aloud. A short sentence produces two visible details, SBI and ₹25,000. | Next advances one page. Skip goes straight to language selection. |
| [10 · Confirm each step](10-guide-2.html) | The guide names who acts. Turant supplies the words, the person calls the bank and the person submits the complaint. The one-time-password reminder sits beside those instructions. | Follow Next or Skip from the same positions as page one. |
| [11 · Choose speaking languages](11-guide-3.html) | English and Hindi appear together before the picker opens, with Hindi also written in Devanagari. This explains the defaults without asking the person to make the same decision twice. | Choose languages opens Lane M’s first-open picker. |
| [12 · Sign in](12-signin.html) | The account form leads with email and password. A full-width guest route follows it, so someone who needs to report a loss can continue immediately. | Toggle password visibility or choose Continue without an account. |
| [13 · Create an account](13-signup.html) | The three required fields fit in one view. The password length appears beside its field. A privacy line before Create account explains where case data lives. | A password under ten characters fails browser validation. Valid demo inputs open the sample profile. |
| [14 · Signed-in home](14-main.html) | The earlier dashboard used space for a profile-completion ring. Speak now leads, followed by the active case, its next action and the quick actions. Recent cases appear below. | Select the active case to open the one-of-five recovery plan. Block card opens the bank instructions. |
| [15 · My cases](15-cases.html) | Each entry pairs the amount and bank with its date, reporting status and next step. Newest-first ordering follows the app. Open and Done filters make the status easier to scan than the earlier list of report versions. | Filter the two fictional cases. Open the older case to see that all its reporting steps were marked done. |
| [16 · Profile](16-profile.html) | Speaking and reading preferences are visible together. Data deletion opens a separate review with the app’s typed confirmation and optional removal of local cases. Help explains the reporting flow. | Change the text size or voice setting. Open Delete my data to inspect both deletion choices. |

## Decisions for Lane UI

- Keep Skip available throughout the optional guide. The first-run guide, the case filters and the two-language profile preference are marked **Planned**. The reporting flow already has a text-size control and the profile already supports voice replies. The mockup brings those settings together. [Report controls](../../../../bfb-ui/prototype/src/components/TopBar.tsx) · [Account screens](../../../../bfb-ui/prototype/src/pages/AccountPages.tsx)
- Derive Open and Done from outstanding reporting steps. A prepared complaint can still need a call, submission or follow-up. The older 9 December card debit is a second fictional example so the founder can compare it with the active 12 December UPI debit. Both use the brief’s ₹25,000 SBI fixture. [Case progression](../../../../bfb-ui/prototype/src/lib/case.ts) · [History screen](../../../../bfb-ui/prototype/src/screens/HistoryScreen.tsx)
- Keep the bank-block shortcut connected to the bank instructions, with “Call 1930” separately labelled. Preserve the existing account email/password flow and its local-report privacy wording. [App dashboard and privacy copy](../../../../bfb-ui/prototype/src/pages/Journey.tsx)

## Verification

All nine default views fit the 393 × 786 CSS-pixel frame. Playwright Chromium rendered each at 2× for a 786 × 1572 PNG. The board is 4234 × 3826 pixels. Each final screen and the assembled board were visually inspected. The case-list markup and the welcome illustration’s spacing on narrow displays were corrected during review.

Layout checks covered each screen at 320, 360, 390, 393 and 412 px wide, including simulated 47 px top and 34 px bottom insets at 390 px. All 45 checks passed for horizontal overflow, header and footer separation, visible tap targets of at least 48 × 48 px, and text of at least 14 px. The lowest measured text contrast in the default views was 5.13∶1. [Earlier phone screenshots](../../../../bfb-ui/harness/ui-shots/before/393x786/)

The HTML runs offline with embedded fonts and artwork. Browser checks exercised the three guide pages and their Skip routes, password visibility and validation, guest entry, dashboard handoffs, case filters and profile controls. Authentication, calling and deletion are simulations. Profile edits last for the open page. This review used Chromium with simulated phone viewports.
