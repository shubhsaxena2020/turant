# Founder review · Turant mobile

[Open the seven-screen board](board.png) · [Open the design sheet](00-design-system.html) · [Read the design rules](DESIGN.md)

The board follows one fictional ₹25,000 SBI debit on 12 December at 7:10 pm. The recovery plan shows the moment after the person confirms that SBI blocked payment access. The summary shows a later moment, after the person also reports the debit to 1930 and submits the portal complaint. Sending the bank letter is still ahead.

## Screen review

| Screen | What changed from the earlier phone view | What the founder can check |
| --- | --- | --- |
| [01 · Languages](01-language.html) | The single-language bottom sheet becomes a first-open picker. All seven language names fit, and English and Hindi start checked. | Try a third language. The picker explains how to replace one. Continue activates when one or two are selected. |
| [02 · Talk](02-home.html) | In the old talk capture, the large portrait, progress strip and assistant status came before the speaking prompt. The portrait now shares the intro card and Speak is the largest control. | Find Speak, Type instead, Go step by step and evidence import without scrolling at the review size. “Speaking English · Change” reopens the picker. |
| [03 · Listening](03-listening.html) | The spoken sentence and the details extracted from it now appear together. The waveform has a written listening state and the person’s words remain readable. | Compare the transcript to the amount, bank and time chips. Finish speaking and Type instead stay clear of the bottom bar. |
| [04 · Block now](04-block-now.html) | The earlier block panel placed bank and national calls side by side among script, outcome and voice controls. SBI’s number and call action now have their own card. The national shortcut stays in the navigation. | Read the suggested words before calling. “After the call” asks whether SBI actually confirmed a block. Opening the call preview alone records no outcome. |
| [05 · Recovery plan](05-steps.html) | The earlier mission view led with totals and trail details, with reporting steps lower down. The five-step plan now leads. A check marks Block as done, and Call 1930 is the highlighted next step. | Open the filled 1930 script. Money trail, Communications and Portal guide each have a visible row explaining what the tool does. |
| [06 · Complaint guide](06-complaint.html) | The earlier portal screen combined reference links, field instructions and acknowledgement controls. This view gives one field the reading area and keeps its read and copy actions beside it. | Start at field 7 of 13. Copy the UTR with its leading zeros. Next field reaches preview and stops there. The person reviews and submits on cybercrime.gov.in. |
| [07 · Case summary](07-done.html) | The earlier Done view announced that the written complaint was ready. This later case view shows the disputed payment, the actions the person reported and the outstanding bank letter. | Share case packet opens its contents for review. View recovery steps returns to the later three-of-five state. |

## What Lane UI can carry forward

The review uses the in-progress branch’s paper, ink, action teal, deep teal, mint selection fill, waveform mark, mobile header and three bottom shortcuts. The voice card and framed recovery headings also follow the new styles. The exact card contents and states on this board are Lane M proposals for founder review.

1. **Keep the two telephone actions distinct.** Promote SBI on Block now and retain 1930 in the familiar amber position. Keep outcome confirmation after the call. The SBI fraud entry in the app’s helpline data is **1800 11 1109**, checked 5 December 2026. [App helpline data](../../../../bfb-ui/prototype/src/data/helplines.json)
2. **Keep the three case tools visible in the single-debit flow.** A short description under each name tells a first-time user where to check a payee, prepare a bank letter or fill the complaint. Preserve the existing evidence review and permission steps behind those entries.
3. **Carry verified facts through to the end.** Format long identifiers for reading, copy the original digits and show the next unresolved task in the case summary. The 13 guide positions follow the app’s own field order. [Single-debit guide definition](../../../../bfb-ui/prototype/src/lib/singleDebit.ts)

## Verification

Each of the eight self-contained HTML files has a matching 786 × 1572 PNG, rendered in Chromium at a 393 × 786 CSS viewport and 2× device scale. The 5942 × 1912 board uses the seven journey PNGs in one labelled row. The HTML loaded offline with embedded fonts and illustrations.

All eight renders and the board were visually inspected. The listening fallback was brought fully into view. The three case tools changed from narrow tiles to full-width rows so “Communications” and its description have room. Every default screen now fits the review frame without scrolling. All visible text is at least 14 px, explanatory paragraphs are at least 16 px, and the lowest measured default text contrast is 5.13∶1.

Layout checks covered all eight files at viewport widths of 320, 360, 390, 393 and 412 px, including simulated 47 px top and 34 px bottom safe areas at 390 px. The fixed-size review frame stays centred on larger viewports. Checks found no horizontal overflow or header/footer collisions, and visible button targets measured at least 48 × 48 px. The language limit, change-language return, bank outcome confirmation, 13-field traversal and later summary-to-plan state were exercised offline.

These are review mockups with selected local interactions. Speech input and the transcript are illustrated, bank calls and packet sharing open previews, and the portal guide uses fictional values. Live services and physical Android/iPhone behaviour are outside this verification. The comparison used Lane UI’s [393 × 786 before captures](../../../../bfb-ui/harness/ui-shots/before/393x786/).
