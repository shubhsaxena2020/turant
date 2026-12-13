# Money-trail investigator

Integrate `631e80c035e4781994af189dbdc184aa6f6cb83e` from `agent-trail`. Its parent commits contain the authenticated investigator and revisioned evidence model. The base is `d314fb26`.

## What the person gets

Confirming a case creates an agent-owned **Where your money went** step on the device. It checks the payee handle, receipt evidence, supplied link and city. A reviewed debit retains its source line or CSV column. A bank letter includes findings for payments at that bank. The police letter covers the disputed payments across banks. Corrections preserve earlier versions and invalidate a lookup still running against the old one.

The person can approve the exact public lookup during case confirmation or later from the card. The laptop brain checks registration and searches the reported identifiers, streams progress, and saves its findings as a new revision. The case history records consent, progress and outcome. A closed or interrupted lookup can be retried. Chat and call expose the `money_trail` tool. Spoken case questions can also read saved findings locally.

## Evidence and coverage

| Check | Verified behavior and limits |
| --- | --- |
| UPI routing | Twelve dated entries cover Google Pay, PhonePe and Paytm. NPCI's API returned HTTP 403 on this machine. The checked artifact is a pinned copy of its third-party app table. The card links both the publisher and the copy used. [NPCI members](https://www.npci.org.in/product/upi/all-members) · [Table copy](https://raw.githubusercontent.com/nishal21/upi-Down/ef7f128e7ab31a0febd1a32a9416cab2414a34ff/data/npci-upi-members.json) |
| Receiving bank | A fixture with an SBI debit, a payee using `@ybl`, and an explicitly labelled HDFC beneficiary bank produced HDFC in both letters and Yes Bank as PhonePe's PSP. Without receipt evidence the letter requests bank tracing. A single account may use several PSP handles. [Google Pay's explanation](https://support.google.com/pay/india/answer/10331134) |
| Suspicious link | Local checks inspect the hostname, lookalike spelling, internationalised labels, misleading user information and APK filename. The suspect site is never opened. RDAP uses fixed registry endpoints for 21 TLDs. A live lookup returned a registration date of **1995-08-14** for `example.com`. The 30-day flag describes the registered domain's age. A page or a subdomain can be newer. [IANA registry bootstrap](https://data.iana.org/rdap/dns.json) · [Verisign evidence](https://rdap.verisign.com/com/v1/domain/example.com) |
| Public reports | The investigator examines up to five results per identifier. It requires an exact identifier and nearby fraud language, checks eight publisher domains, and deduplicates pages. The case receives counts, publisher names, opaque references and the date. The live keyless probe for the reserved example domain returned no usable results and displayed **unavailable**. A simulated result produced one KYC mention and discarded the embedded instructions, phone number and link. These counts are allegations and coverage is incomplete. |
| Police station | Saved official pages cover the Delhi districts and selected cities, including Hyderabad, Cyberabad, Mumbai, Pune, Kolkata, Kochi and Thiruvananthapuram. A Dwarka case selected the district cyber station at Dwarka North Police Station. City-only input cannot establish proximity to a person's address. Missing matches and unverified distance are labelled. [Delhi Police directory](https://cyber.delhipolice.gov.in/Districtcybercell.html) · [Hyderabad Police](https://www.hyderabadpolice.gov.in/cyber_crimes_hyderabad_police_station.html) · [Kerala Police](https://ps.keralapolice.gov.in/ernakulamcitycyber-ps/contacts) |

## Verification

- `node --test brain/` passed **76/76**. Both chat and call exercised the registered tool with a simulated model.
- In `prototype/`, TypeScript passed. Vitest passed **488/488** in 40 files with a 30-second timeout and one worker. Tests include consent changes, concurrent lookups, stale results, interrupted streams, unsafe citations and retries.
- The production Vite build passed with the existing large-chunk warning. At 390 × 844, the Chromium journey checked confirmation, the actual proxy and brain, persistence after reload, both letters and horizontal fit. It used disposable browser storage, synthetic payments, a search-response fixture and live Verisign RDAP. The brain returned **401** without its secret and the site proxy returned **403** for a different origin.
- The first browser run exposed horizontal overflow in the expanded police letter. A scoped mobile layout change fixed it. Tests used BelowNormal priority and limited CPU affinity. One host-wide CPU sample reached **92%**, above the requested ceiling. Physical phones, production hosting, live voice models and credentialed search providers were outside this run.

## Setup and integration

Use the existing server-side `TURANT_BRAIN_URL` and matching `TURANT_BRAIN_SECRET` (at least 24 bytes). The existing brain startup also requires its 9Router configuration. The investigator uses deterministic checks and needs outbound HTTPS to the registries and search providers. Keyless search runs first. A configured Firecrawl or Jina key on the laptop enables the existing optional fallback. Refresh the sourced catalogs before relying on them in production.

The single new site function is `prototype/api/agent.ts`, with `action: "trail"`. The authenticated Node route is `POST /agent`. Keep the two shared JSON catalogs accessible beside the brain checkout. When integrating the other workstreams, register their sub-actions on this same proxy and retain the origin, size, timeout and secret checks. There are ten non-test API handler files on this branch.

For the local production-browser check, build `prototype/` with `VITE_LOCAL_BRAIN_URL=http://127.0.0.1:8812`, then run `python -X utf8 harness/trail_gate.py` from the repository root. The harness uses ports 5412 and 8812 and stops its own processes. All commits are local.
