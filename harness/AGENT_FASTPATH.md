# Single-debit recovery on agent-actions

Commit to deploy: `8d9e8be3c080a41c5b84efe3b146b01e09b7a39a`.

From the ordinary Report microphone, “₹12,000 SBI se gaye, link click kiya tha, 20 minute pehle” opens **Block now** with the SBI fraud line and **Dial 1930** in the first viewport. The browser extracts one debit. It shows the amount before the first confirmed action, keeps the UTR empty until supplied, and preserves the original report time across reloads. Smaller INR debits can take the same path. Multiple or ambiguous payments remain available for evidence review.

The bank block, 1930 report, portal filing, bank letter and follow-up each have their own outcome. The person can say “couldn’t get through” and continue to 1930. Acknowledgements receive a read-back before saving. Each changed acknowledgement versions the letter, and the bank receives the two references under separate labels. Copying a value, opening the portal and dialing each require a tap.

## Automated checks

| Command | Result |
| --- | --- |
| `node --test brain/` | 72 passed, 0 failed. |
| `npx tsc --noEmit -p .` in `prototype` | Exit 0. |
| `npx vitest run --testTimeout 30000` in `prototype` | 38 files passed, 483 tests passed, 85.02 seconds. |
| Vite production build against loopback port 8803 | 156 modules transformed, build completed in 12.97 seconds. Vite reported JavaScript chunks above 500 kB. |

## Browser results

Each journey used the production build on loopback port 5403 and a fresh Chromium context. The browser gate supplies transcripts through the speech-recognition event interface, records the text sent to speech synthesis and the clipboard, and reads the resulting IndexedDB case. The connected-entry fixture supplies only the assistant-availability response. A model turn fails the gate. The offline run caches the shell, disconnects the browser before the loss report, and reloads twice while disconnected. [Browser gate](fastpath_gate.py)

With the isolated preview running on port 5403, `python harness/fastpath_gate.py` runs the four journeys from the repository root.

| Device and entry | Observed output |
| --- | --- |
| Desktop, connected-entry fixture | One SBI debit of ₹12,000. First reply showed Block and 1930. The letter contained 1930 acknowledgement `00123` and portal acknowledgement `00004567`. |
| Desktop, brain stopped and browser offline | Same full journey. The guide restored Citizen login after reload. Copying the fraud amount wrote `12000`. A second reload restored the bank letter and both numbers. |
| Pixel 7 emulation, connected-entry fixture | A fresh ₹18,450.75 HDFC report named PhonePe and a fake KYC call. The script showed HDFC, PhonePe and the amount including paise. The portal amount copied as `18450.75`. Both references reached the letter. |
| Pixel 7 emulation, brain stopped and browser offline | The same HDFC report completed all five steps. The saved case had one debit of 1,845,075 paise, five timestamped outcomes and both acknowledgements. |

All four journeys traversed 13 guide items. Saying “next” read the next field, and “what’s left?” answered from the saved case. The journeys reached the letter with a missing UTR and used no paste. A separate SMS check after the offline desktop journey read back `000000000041`, added it to the original payment after confirmation, and retained both complaint acknowledgements.

A separate portal tap used an intercepted destination with popups disabled. Browser Back returned to the saved portal step with the handoff outcome pending. The existing offline evidence regression also passed. Four alerts produced ₹14,500 disputed, a Hindi correction reduced it to ₹10,000, an old version refused copy, and a reference-only revision preserved the corrected total. The legacy ₹500 case reopened in its original document view. [Existing evidence regression](mission_gate.py)

A separate recorded-audio check fed a synthetic ₹12,000 SBI report into Chromium’s microphone capture and selected the app’s in-page Whisper recognizer. The app displayed “I heard you, but the voice model could not download on this connection.” The check timed out after 150 seconds before reaching Block. First-use acoustic recognition remains unverified. The four passing journeys above start at the speech-recognition callback.

## Sources and coverage

The block panel uses the existing directory’s exact bank aliases, contact purpose, official source link and checked date. The public portal guide uses the filing checklist and published citizen manual. Additional choices and private inputs are identified as shown on the portal. A person enters credentials, uploads ID and submits on the official site. Authenticated screen order and live submission remain unverified. [NCRP checklist](https://www.cybercrime.gov.in/webform/Crime_AuthoLogin.aspx) · [NCRP manual](https://cybercrime.gov.in/UploadMedia/MHA-CitizenManualReportOtherCyberCrime-v10.pdf)

Automatic approval review rejected both the credential-backed brain launch and an isolated launch with a synthetic credential as “blocked by policy.” Live 9Router inference and live screenshot transcription therefore remain unverified for this candidate. Receipt tests checked consent, time and UTR crop review, preservation of leading zeros, and abstention on invalid fields using instrumented responses. Physical Android and iOS microphones, native dialers and actual bank or portal delivery remain untested.

Heavy runs used BelowNormal priority and one logical CPU. Observed host-wide utilization reached 94% while other workloads were running, exceeding the requested host ceiling. Later heavy gates waited for CPU headroom before starting. No push or deployment was performed.
