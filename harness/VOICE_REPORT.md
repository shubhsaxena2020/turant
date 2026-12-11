# Voice accuracy and responsiveness report

## What changed on voice-acc

The paired 40-case Chrome bench produced 19 fully correct required-field complaints after the changes, up from 15. On the same 80 interruptions, the disconnected chat handled 62, up from zero. A correct required-field complaint must be confirmed in the real review flow and persisted with the expected amount, time, bank and scam type. In both revisions all 40 could be confirmed by the UI. Confirmation alone would have greatly overstated performance.

* **A — diagnosis, 414b990.** The existing development and blind corpus scorer ran on eab1a17 before source changes, with 1,510/1,510 and 432/432 cached transcripts. [Diagnosis](VOICE_DIAGNOSIS.md) · [Frozen baseline](voice-baseline.json)
* **B — recognition, 2dc7a27.** Unsolicited recognizer session ends now have a bounded restart, accumulated final/interim words and a retained silence deadline. Incomplete connectors get extra time. Desktop can replay speech captured beyond a browser session. The number parser recognizes accented Latin transliterations alongside Devanagari. A failed specialized model download can recover on the next turn. The simulated English, Hindi and Hinglish session-break test retained 0/3 tails before and 3/3 afterward. [Models, licenses and prompt decision](VOICE_MODELS.md)
* **C — conversation, 6f9ed8e.** Guided questions can be interrupted. Chat and call handle corrected values and separate questions from stated facts, preserve edited fields, repeat the actual preceding words and slow playback when asked. The disconnected path explains known items or discloses unavailable answers. The connected prompt prioritizes the current request. Bank contact guidance points to the official app or card. The only reporting contacts it should quote are 1930 and cybercrime.gov.in.
* **D — practical proof.** The bench packages 74 distinct synthetic clips for 40 fictional reports and their 80 interruptions, plus four credited FLEURS human recordings. The Chrome smoke test exposed stale history in hands-free Chat: a second answer could replace the preceding exchange. The screen now delivers the listening outcome to the current render. Saved history is covered by a component regression. [Judge scorecard](SCORECARD.md) · [Machine-readable results](SCORECARD.json) · [Rubric and replay](scenarios/README.md)

## What improved and what did not

| Measurement | Before | After |
| --- | ---: | ---: |
| Cached large-v3 clean development, fully correct | 70.5% | 70.5% |
| Cached large-v3 clean blind, fully correct | 66.1% | 66.1% |
| Correct required fields on confirmed synthetic reports | 15/40 | 19/40 |
| All expected fields correct with zero extras | 13/40 | 17/40 |
| Time correct on the saved complaints | 29/40 | 33/40 |
| Amount / bank / scam type correct | 33 / 38 / 29 of 40 | 33 / 38 / 29 of 40 |
| Synthetic scenario UTR exact | 0/3 | 0/3 |
| Disconnected off-script turns handled | 0/80 | 62/80 |
| Connected real-model text probes passing rubric | 6/6 | 6/6 |
| Connected text probes passing the separate model judge | 3/6 | 3/6 |
| Median synthetic processing time, GPU decode plus browser response display | 692 ms | 867 ms |

English completion improved 5→7/10 and Hindi 4→6/10. Hinglish remained 4/10. Bengali, Telugu and Tamil remained 0/2 each, Kannada and Marathi 1/2 each. The deterministic judge can miss equivalent multilingual answers. Repeated questions share audio, so 80 turns are not 80 independent speakers.

The revision-blind cx/gpt-6.2-sol judge also scored the disconnected replies 0→62/80 overall, with some different per-language decisions. On connected probes it passed the refusal only after the change but passed the UTR explanation only before: the new answer implied all bank transfers have a 12-digit reference. It also flagged bank-contact priority and an overly certain scam classification. The keyword rubric passed those answers. The connected agent therefore still needs factual review.

**Regressions.** Browser processing rose in all eight synthetic language groups. The original outage path displayed a static notice, while the new path generated and displayed a contextual reply. Neither number measures audible response time. On the six connected probes, first-reply latency rose for bank-first (5145→5745 ms), refusal (2051→3275 ms) and correction (3955→4910 ms). Other probes were faster; one run per condition cannot establish a latency trend. The corrected-time answer also asked two follow-up questions despite the instruction to ask one.

**Acoustic accuracy.** On the original clean corpora WER/CER were 56.94/32.55% for development and 56.69/30.02% for blind, identical before and after. These replays share archived words. On six new synthetic development clips, an actual OpenVINO domain prompt changed WER 27.71→27.11% and worsened CER 26.28→26.58%. Both decodes retained all 25 expected fields and completed 6/6 stories. The production browser keeps its measured language-specific weights and unprompted decoding.

The fresh OpenVINO turbo recordings scored 49.0% WER and 44.0% CER across 74 synthetic clips. For the four human clips WER was 22.1% and CER 5.0%. These are separate sets with different material. Hinglish had 91.6% literal WER: Roman references often became Devanagari. Kannada CER was 136.8% on four clips. The existing field comparator is more informative for identifiers than general text similarity.

## Scope of verification

**E — Northeast India dataset.** The public metadata lists CC BY 4.0 and gated access. The Hugging Face client's access check returned HTTP 401. No authenticated Hub token was available, and the browser session could not be verified. The optional evaluation was skipped. There are no measured results for Khasi, Garo, Mizo, Nagamese or Kokborok. [MWirelabs dataset card at the checked revision](https://huggingface.co/datasets/MWirelabs/northeast-india-voices/tree/1dcc6d5a96dcf58a758d748242c48a3c584e8b30)

Chrome 158.0.8127.108 also decoded eight packaged clips with each revision's actual Swift q8 in-page fallback. Each pair produced identical text. Synthetic WER was 27.9% on two English stories, 111.9% on two Hindi stories and 53.8% on two Hinglish stories. The Hindi model often transcribed into Latin script. On the single human samples WER was 15.8% for English and 100% for Hindi. Median warm decode was slower on synthetic Hinglish (6692→6704 ms) and on both individual human clips (English 6026→6276 ms, Hindi 6860→6907 ms). English and Hindi synthetic medians fell slightly. These single-thread laptop timings are separate from GPU and browser interaction timings. The GPU recordings used OpenVINO GenAI 2026.4.1.0 and edge-tts 7.4.2.

Browser complaint results use real application state and IndexedDB, decoded audio delivered through controlled Web Speech callbacks, and an unavailable chat endpoint. They exclude Google’s hosted recognizer and physical microphone characteristics. The real connected-agent probes exercise both streaming and non-streaming implementations using fictional text. Bank contact and credential guards are tested with specific inputs. Open-ended factual correctness and arbitrary phrasings are not established by this sample.

There were no original human recordings in this worktree. The human sample is existing licensed read speech, including American English. No human Hinglish or fraud conversation was verified. No physical phone, real banking information, external complaint submission, deployment or push was involved. The self-hosted Telugu, Kannada and Tamil ONNX files are absent from the checkout.

**Final checks.** All 323 prototype tests and all 47 brain tests passed. The production build succeeded with a Vite warning about chunk size. To replay the paired bench on Windows, run `npm run bench` from `prototype`. The default run reuses the recorded audio decodes and connected-model responses. The [bench instructions](scenarios/README.md) describe how to regenerate them.
