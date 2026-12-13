# Turant for Android

Open [Home](A01-home.html) to try the journey or zoom into the [nine-screen board](board_android.png). The screens use a 412 × 915 dp review frame. Each HTML file embeds its fonts and artwork. Keep the nine files together to follow links between screens.

## Colour and type

| Role | Token | Application |
| --- | --- | --- |
| Espresso | `#37251D` | Status bar, app bar and rounded introductory panels |
| Cream | `#FBF6EF` | Page background |
| Warm white | `#FFFCF8` | Case cards, forms, navigation and list rows |
| Reading ink | `#30231E` | Titles and body copy |
| Secondary ink | `#705E53` | Times, field labels and supporting text |
| Action ember | `#B83D14` | Buttons, selected navigation, links and line icons |
| Light ember | `#FFAC79` | The voice prompt, waveform and highlights on espresso |
| Pale apricot | `#F7E5D5` | Icon tiles and extracted details |
| Hairline | `#E8D9CA` | Card edges, row dividers and the navigation boundary |
| Completed | `#314C36` on `#E1EDDD` | Done label on the older fictional case |

EB Garamond sets the greeting card headline, section headings and words the person can read aloud. Its italic calls attention to *say*. Figtree carries instructions, input labels, buttons and dates. JetBrains Mono keeps the bank number and transaction reference easy to check digit by digit. The dark ember carries white button labels. Its lighter counterpart stands out on espresso.

## Components

- **Android frame.** System time, connectivity and battery indicators sit above the app. Inner screens have a back action. The five-item navigation bar includes a raised centre microphone and a separate bottom gesture bar.
- **Home hero.** The supplied Turant illustration sits to the right of the prompt. A cream pill starts the voice report. The dot control advances to bank blocking and complaint preview. The hero stays on the selected tip until the person advances it.
- **Photography.** The case cards use two original still lifes of a phone and an unbranded bank card. A handset illustrates calling and a paper envelope illustrates correspondence. The profile portrait is a crop of the supplied fictional illustration. Photography stays behind a dark gradient wherever it shares space with text. [Original four-photo sheet](android-still-lifes.jpg)
- **Touch and shape.** Interactive targets are at least 48 × 48 dp in the review frame. Compact pills use a larger transparent hit area. Cards use 13–20 dp corners, with up to 27 dp on the brown headers. A faint shadow and a thin edge separate white cards from cream paper.
- **Progress.** Numbered rows, checks, written status and a five-part progress indicator show the person’s next action. Opening a dialer never marks a recovery step done.
- **Local controls.** The browser supplies focus outlines, labelled form fields and modal focus management. Decorative imagery and line icons are hidden from assistive technology. Text identifies the action even when its icon is unavailable.

## Screen map

| Screen | How the reference layout serves the recovery flow |
| --- | --- |
| [A01 · Home](A01-home.html) | Search, notifications, avatar and greeting share the espresso header. Five category tiles lead into voice intake. Two photographic case cards show amount, bank, status and elapsed time. The dark first-hour banner opens the 1930 dialer on tap. Two compact rows open the plan and complaint. |
| [A02 · Listening](A02-listening.html) | The hero becomes a waveform with a written listening state and language. A cream transcript card and fact chips show what the person can check when they stop. |
| [A03 · Block now](A03-block-now.html) | A handset introduces the bank call. SBI’s number, source and call button occupy one card. The spoken script and the person’s confirmation come afterwards. |
| [A04 · Recovery plan](A04-recovery-plan.html) | Five ordered rows adapt the reference list. The next row opens the 1930 script. Money trail, communications and portal guide sit below the steps. |
| [A05 · Complaint preview](A05-complaint-preview.html) | A paper slip groups portal-ready values. The UTR has a copy control. A separate note explains that the person reviews and submits on the official portal. |
| [A06 · Cases](A06-cases.html) | Larger photographic case cards pair the disputed amount with the date, status and next task. The All, Open and Done chips filter the two fictional records. |
| [A07 · Case detail](A07-case-detail.html) | An apricot payment card anchors the amount. The money trail pairs the payee handle with the UTR. The timeline separates the disputed debit, the confirmed bank block and the outstanding 1930 call. |
| [A08 · Sign in](A08-sign-in.html) | The espresso welcome panel leads to a single account card. The Planned phone and email routes use a sample OTP that the person enters by hand. The guest route leads directly to Home. |
| [A09 · Profile](A09-profile.html) | The illustrated avatar anchors the header. Icon rows group language, voice, saved bank, consent and deletion controls. Deletion has a separate review with typed confirmation. |

## Case copy and scope

The review takes place on 13 December 2026. The open example is a ₹25,000 SBI UPI debit from 12 December at 7:10 pm. The second example is a ₹25,000 SBI card debit from 9 December at 4:30 pm. Recovery plan and case detail show the open case after the person confirms that SBI blocked payment access. A03 shows the earlier call and confirmation step. The completed card case opens its own detail view.

The app’s helpline directory gives **1800 11 1109** for unauthorised SBI electronic transactions and records a check on 5 December 2026. A03 links to SBI’s official contact page. **1930** is the separate national helpline. [SBI Contact Us](https://sbi.bank.in/web/customer-care/contact-us)

The prior boards supply the case facts, script, UTR and phone-local privacy wording. Small Planned labels identify proposed product features, including category shortcuts, case search, alerts, filters, account OTP, saved bank, language preferences and consent settings. [Journey review](../mockups/REVIEW.md) · [Account and case review](../mockups/REVIEW2.md)
