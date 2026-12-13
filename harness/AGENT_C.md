# Builder C · Recovery mission integration

The local release candidate is `e611e270e5c29db04887241604ae3ab81c6e8f43` on `agent-actions`. It includes the evidence branch through `2b4b9090` and filings through `f36b08c9`. The first commit, `04affe7f`, published `prototype/src/lib/mission.ts` and the schema-v1 synthetic fixture. This run made no push or deployment.

## What works

From **Report**, open **Review payment evidence and reporting steps**. Paste alerts or a labelled debit/credit CSV, review the rows, and confirm. The browser keeps the accepted evidence, transaction decisions, approved narrative and earlier revisions in the existing IndexedDB case. A person can reach urgent contacts before saving evidence.

The mission prepares a bank letter, portal worksheet, evidence index and 1930 notes. A correction changes the ledger and regenerates the applicable document. A bank report records its own reference and used revision. Withdrawing a disputed debit generates an amendment for that bank. Pinned documents show their original ledger and check the saved revision on export.

Chat, guided inputs and the call screen share a local command dispatcher. It supports Hindi and English payment corrections, read-back, confirmation, skip, resume and channel-specific outcomes. The optional model offer has the shape `{kind: "mission", intent: "review_row" | "prepare_packet" | "record_outcome" | "resume"}`. The remote projection contains the revision, row count and enumerated channel states. The browser resolves recipients and commands locally. A versioned device handoff checks the revision and step sequence, persists a receipt, then invokes the device action under the case lock. Reporting an outcome is a separate user action.

## Verification

The production browser harness is `harness/mission_gate.py`. It uses disposable Chromium storage, a 390 × 844 viewport, a mock speech recognizer and an instrumented clipboard on the isolated preview at port 5403. It caches the shell, disconnects the browser, and enters fresh synthetic alerts through the ordinary reporting screen.

- Four alerts produced two disputed debits totaling ₹14,500. The duplicate and ₹800 credit did not add to the loss.
- A bank report saved `DEMO-42`. A Hindi recognition result selected the second debit for read-back. Confirmation reduced both the case and portal worksheet to ₹10,000 and produced the bank amendment. The pinned v1 copy attempt left the clipboard untouched.
- Offline reload restored the bank reference and the corrected revision. A request to call 1930 opened the script on screen. Changing only the UTR advanced the case to v3 while the amount remained ₹10,000.
- The standalone brain suite passed 72/72. TypeScript passed. The production build succeeded with Vite’s existing large-chunk warning. The last combined frontend and browser gate outputs are recorded below.
- C exercised the mounted receipt endpoints on isolated port 8803 with synthetic authentication and a stubbed upstream. The authenticated route returned 401 without its secret, a different browser origin returned 403, an unsupported MIME type returned 415, and the authorized synthetic request returned 200. A separately exercised two fresh receipts and an unreadable image through the mounted live 9Router path on port 8801. See [Builder A’s report](AGENT_A.md) and [Builder B’s report](AGENT_B.md).

| Final candidate gate | Observed output |
| --- | --- |
| `node --test brain/` | 72 tests, 72 passed, 0 failed |
| `npx tsc --noEmit -p .` | Exit 0 |
| `npx vitest run --testTimeout 30000 --maxWorkers 1` | 37 files passed, 478 tests passed in 106.71 s |
| Production build | 21.87 s, main bundle 661.52 kB before gzip |
| Offline browser journey | Exit 0. The ₹14,500 → ₹10,000 correction, v1 refusal, v3 UTR update and legacy ₹500 document all passed. |

The first browser probe needed a narrower selector because both the summary and document correctly displayed the gross total. A later probe explicitly finished the simulated speech turn. A build overlapped a source edit and failed to parse the partially written file. The final build ran against the committed application. The browser gate also needed a longer startup timeout under load.

## Timing and remaining risks

The first combined merge preceded the nominal minute-60 checkpoint. The workspace clock advanced from approximately 07:42 to 09:01 IST between observations. The scheduled minute-60 checkpoint was missed. C resumed with final integration, kept heavy commands BelowNormal with one logical CPU available, and reran the release gates. One host-wide sample reached 100%. Later samples were below 75%. The host-wide ceiling could not be guaranteed.

Automatic command review blocked C’s attempted credential-backed isolated brain launch. The denial reported “blocked by policy.” C used the synthetic transport test described above. Physical iPhone and Android behavior, microphone accuracy, independent Hindi template review, native share/print/mail completion and a deployed HTTPS build remain unverified. An operating-system handoff records a request. Only the person can say that a report was actually received.

The local mission does not yet persist a user-selected follow-up reminder or parse pasted bank acknowledgements. The legacy calendar action remains available outside mission mode. Entry of complaint references and contact times is manual or via supported local phrases. The current UI does not synchronize outcomes across devices. Historical revisions preserve accepted facts and ledger entries. Recipient metadata can reflect later self-reported contact details.
