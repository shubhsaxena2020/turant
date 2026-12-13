# Builder B · Dispute documents

The verified document implementation is **cdbf2910** on **agent-filings**. It consumes Builder C’s schema v1 and uses the same posted-debit and linked-recovery calculation as the mission planner. The first combined merge, **130b0e33** on agent-actions, contains the document engine and component through **3e59d634**. C owns the final merge and combined app verification.

## What a person can prepare

- An itemised letter for one bank, a portal worksheet with individually copyable values, an evidence index, and an amendment addressed to a recipient who received an earlier version. English and Hindi templates preserve the person’s original wording and the spelling of identifiers. A worksheet identifies missing values and directs identity uploads to the official portal. [Public filing checklist](https://www.cybercrime.gov.in/webform/Crime_AuthoLogin.aspx)
- Each packet shows its version. Each confirmed debit appears once. The evidence index names each supporting source and location, including corroborating alerts. Only linked, confirmed recoveries reduce the outstanding amount. Each bank receives its own entries. Exact reference labels, leading zeros, source date text and paise survive export.
- The bank draft requests investigation and an acknowledgement. It uses the person’s account of approval or discovery, flags missing details and keeps alert receipt and contact times separate. The legacy bank and portal generators also no longer assert lack of consent by default.
- Copy, print/PDF, email and native sharing each require a tap and a revision check. Bank email opens with an empty To field. The directory supplies official telephone purpose, source and checked date. Only the selected document goes to the print frame.
- An amendment identifies the complaint reference, previous and current versions, withdrawn or corrected rows, remaining payments, and both totals. A reference-only correction creates a meaningful amendment even when the total is unchanged. Withdrawing every debit still produces a correction to zero.

## Gate evidence

| Check | Observed result |
|---|---|
| Contract fixture | Two disputed debits, ₹10,000 and ₹4,500. Gross ₹14,500, recovered ₹0, outstanding ₹14,500. Reference 000000000042 retained. The second reference is blank. Two source alerts support the first debit. |
| Actual parser and store | A’s synthetic alerts produced four sources and three transaction rows. The first reference was 000000000041. The unrelated ₹800 credit and available balance stayed out of the packet. |
| Blind input | Devanagari digits in two new INR debits, ३,२५०.५० and ७९९.२५, plus an unmatched ८०० credit. The Hindi worksheet returned gross 404975 paise, recovered 0, outstanding 404975. It retained 000000000301 and 000000000302 under their original labels. |
| Correction and reload | In isolated Chromium, the bank outcome stored DEMO-42 against v1. The actual review-row command withdrew ₹4,500 in another tab. v2 showed a ₹10,000 correction. A v1 tap could not reach the clipboard writer. Reload restored v2. |
| Mobile and print | At a 320 CSS-pixel viewport the document had no horizontal overflow. Chromium rendered the guarded print frame to one A4 PDF page, 28,403 bytes. Extracted text contained the payment reference and ₹14,500. |
| Component checks | Eight tests covered exact-text copy, field copy, stale mail/print/share, native share cancellation, bank selection and final-debit withdrawal. Filings tests also cover missing references, partial recovery, foreign currency, source privacy, legacy records, and same-total reference changes. |
| Branch gates | Brain 68/68. TypeScript passed. Vitest 443/443 across 32 files with a 30-second timeout and one worker. |

The browser check mounted the production FilingPacket with the real parser, IndexedDB store, Web Locks and mission commands in a local harness. It instrumented the clipboard writer and rendered the selected print frame through Chromium’s PDF engine. It exercised no external mail, bank, portal or phone service.

## Integration and remaining checks

C’s MissionPanel source now mounts FilingPacket directly and supplies the selected recipient, reported revision, language, alert receipt time and self-reported contact time. Supply a prior snapshot only for the revision that the person says that recipient actually received. A prepared or cancelled handoff alone does not identify a previous filing. The component passes revision and recipient to the copy and handoff callbacks.

An early browser probe passed a full MissionSnapshot back into publishCase as a ledger. The old revision embedded in that object overrode the new envelope when missionSnapshot spread the ledger. The normal review-row command uses the revision’s ledger and passed the same probe. C can harden missionSnapshot by placing the trusted schema, case ID, revision and fields after the ledger spread.

Physical Android and iOS printing and native mail/share dialogs, independent Hindi-language review, and the complete production entry-screen journey remain outside B’s verified coverage. The local mobile test used Chromium emulation. The print result covers the two-debit fixture. C’s combined suite and device report determine integration and release status.
