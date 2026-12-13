# Builder A · evidence and reconciliation

The offline importer is on `agent-evidence`. In the first combined build (`130b0e33`), a local run through A's parser, C's case publisher and B's bank and portal templates produced:

    offline combined v1 | grossMinor=1450000 | bank and portal text PASS
    offline combined v2 | grossMinor=1000000 | bank and portal text PASS

The review component exports `EvidenceReview({ledger, onChange})` as specified in C's contract. Its callback returns a draft. The host owns confirmation, revision checks and persistence. All ledger arithmetic calls C's `missionTotals` as of `eaf490c8`. Use `reviewEvidence(ledger, id, decision)` for a voice-originated dispute decision as well: a reference with conflicting amounts must be settled before counting a debit.

## Screenshot route handoff for C

The gated 9Router test used two synthetic PNGs with different random amounts and leading-zero UTRs absent from the prompt, and a crop containing no readable fields. The plain JSON request requires `stream: false`. The exact/exact/abstain score was **3/3** using `cc/claude-sonnet-5-5`. The first run without that flag could not decode the three responses.

C owns the following mount in `brain/server.mjs`. Import `evidenceVision` from `./evidenceVision.mjs`, add `/v1/evidence` to the existing browser route list, then dispatch the following before the 64 KB chat/call gate and after the existing browser-origin check. Both routes retain the existing secret/origin and rate checks.

    if (route === '/evidence') return evidenceVision(req, res, { browser, secretOk, allowed, router, send });

The hosted route is `POST /api/evidence` and the authenticated upstream is `POST /evidence`. The local browser route is `POST /v1/evidence`. Each handles one PNG/JPEG up to 1,500,000 bytes. A separate tap must explicitly send the selected image.
