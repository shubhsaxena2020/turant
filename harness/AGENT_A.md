# Builder A · evidence and reconciliation

The verified evidence implementation is **3e43a3b0** on `agent-evidence`. In the first combined build (`130b0e33`), a local run through A's parser, C's case publisher and B's bank and portal templates produced

    offline combined v1 | grossMinor=1450000 | bank and portal text PASS
    offline combined v2 | grossMinor=1000000 | bank and portal text PASS

The review component exports `EvidenceReview({ledger, onChange})` as specified in C's contract. Its callback returns a draft. The host owns confirmation, revision checks and persistence. A uses C's `missionTotals` and C's integrated command handler calls A's `reviewEvidence` for voice-originated dispute decisions.

## Evidence gates

| Check | Observed result |
|---|---|
| Alert and CSV fixtures | Four sources became three rows. Two sources support the ₹10,000 debit with UTR 000000000041. The ₹4,500 debit has a blank reference. The ₹800 credit is excluded. Selecting both debits as disputed brought the total to ₹14,500. |
| Source traceability | Text points to original line and character offsets, including Devanagari digits. CSV points to physical line and column. The test with equal balance and debit amounts selects the debit occurrence. Stored excerpts omit full account numbers, incidental credentials, contact numbers and balances. |
| Retry, equal payments and conflicts | Re-pasting in a different order or re-importing an existing missing-ID line preserves the reviewed ledger. Distinct strong IDs and different account contexts survive as separate rows. Conflicting amounts for one reference are held pending until the incorrect observation is excluded. |
| Recovery and correction | A ₹43.05 credit against a ₹500.25 debit counted only after explicit linking. Outstanding became ₹457.20. Withdrawing the debit removed the allocation. A reference-only edit retained the row ID, earlier sources and gross total. |
| B's blind amounts | The two Devanagari amounts ₹३,२५०.५० and ₹७९९.२५ produced 404975 paise disputed and outstanding. The unmatched ₹८०० credit added zero recovered. UTR 000000000301 and RRN 000000000302 retained their labels. |
| Full A branch gates | `node --test brain/` passed 71/71. `npx tsc --noEmit -p .` exited 0. `npx vitest run --testTimeout 30000 --maxWorkers 1 --minWorkers 1` passed 457/457 in 35 files, 43.62 s. Runs used BelowNormal priority. |

## Screenshot gate and integration

The gated 9Router test used two synthetic PNGs with different random amounts and leading-zero UTRs absent from the prompt, and a crop containing no readable fields. The plain JSON request requires `stream: false`. The exact/exact/abstain score was **3/3** using `cc/claude-sonnet-5-5`. The first run without that flag could not decode the three responses.

After C added the route to the integration worktree at `bb37b07e` plus its server mount, A launched that brain on isolated port 8801. On two fresh synthetic receipts both amounts and both UTRs matched exactly. Each proposed crop covered 100% of its printed field's bounding rectangle. A third unreadable image returned HTTP 200 with both fields null. An untrusted browser origin returned 403 and the authenticated route returned 401 without a secret. The test stopped its own brain process.

The browser selects and previews one PNG/JPEG locally. A separate tap sends the whole image to the provider. The user checks each proposed value against its source crop, identifies the direction of the posted payment and confirms before adding it. The ledger stores fields and crop locations. The user keeps the original image. The hosted binary proxy, authenticated brain route and origin-checked local route each have a 1,500,000-byte limit. This run used a local backend.

The first isolated unreadable-crop request returned 503. The handler now treats an unstructured transcription as having zero usable fields. The mounted live retry above exercised the abstention path. Provider timeouts and upstream failures still offer pasted text or manual entry.

## Remaining coverage

The CSV dialect requires explicitly labelled debit and credit columns. Ambiguous headers and shifted records request corrected columns or pasted alerts. Foreign-currency rows stay outside INR totals. The receipt tests used synthetic PNGs and an instrumented React component. Physical iPhone and Android camera selection, real bank screenshots, and production hosting remain unverified by A. C owns the combined app, browser journeys and final release decision.
