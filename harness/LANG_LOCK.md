# Lane L speech language lock

The tested implementation is `10c568d674810ee745f580607306e856afb2c904` on branch `lang`, based on `84d9e3c3`. The final commit adds this report. Resolve its exact hash with `git rev-parse "lang^{/^Record Lane L verification}"`.

## What changed

On first entry to a call, chat or the guided flow, the picker suggests English and Hindi. It accepts one or two of the seven supported languages. Hinglish uses the Hindi and English pair. The first selected language is primary. Save persists the ordered list under `turant.speechLanguages` on the device and updates the previous primary-language setting. A dismissed picker leaves the prior speech behavior available. Blocked storage keeps a selection in memory for the session.

The browser sends the same short codes on every STT chunk, for example `langs=hi,en`. Both the site proxy and direct brain route pass them to local Whisper. One code forces its token. With two, the request's generation config contains just their entries from Whisper's language-token map. GenAI takes the highest scoring token in that map before the text decode. The ordinary bilingual turn costs one decode. A bilingual result containing Arabic script with Hindi selected triggers one forced Hindi read. Requests without a choice keep the legacy automatic or forced-Hindi behavior and its Urdu-script retry. [OpenVINO decoder at the installed build revision](https://github.com/openvinotoolkit/openvino.genai/blob/ab01d1771e4/src/cpp/src/whisper/models/decoder.cpp)

The Kaggle fallback uses its reported language and forces a second read only for an out-of-set result or Arabic script with Hindi selected. Hindi script and common Hindi words guide that retry. Otherwise it uses the primary choice. Web Speech and the in-page offline model use the primary locale. The remote repair, chat and streamed reply prompts receive only validated language names. Reply script selects an allowed TTS voice, with the primary breaking shared-script ties. The selection also constrains the existing English-to-Hindi TTS fallback.

## Paired GPU replay

On 13 December 2026 the isolated service on port 8825 reported GPU and `whisper-large-v3-turbo-int8-ov` with OpenVINO GenAI 2026.4.1. The input was all 28 speech recordings in `bfb-e2e/harness/.voice-e2e/audio/manifest.json` in both clean and 5 dB babble conditions. Eight recordings were human FLEURS speech and 20 were synthesized fraud reports, including code-mixed reports such as `fraud-16` and `fraud-19`. The manifest assigns each recording English or Hindi as its main language.

Each of the 56 WAV files went to the same warmed process twice, once with `lang=auto` and once with `lang=auto&langs=en,hi`, without a prompt. Requests ran serially, alternating which mode went first. All 112 returned nonempty text. A mismatch means the detected language differs from the manifest or the dominant letter script differs from expected Latin or Devanagari. Code-mixed bank and app names are permitted.

| Measurement | Unrestricted auto | English + Hindi |
|---|---:|---:|
| Wrong language or script, clean | 1 / 28 | 0 / 28 |
| Wrong language or script, 5 dB babble | 3 / 28 | 0 / 28 |
| Wrong language or script, total | 4 / 56 | 0 / 56 |
| Median server time | 819.5 ms | 827 ms |
| 90th percentile server time | 1,552 ms | 1,809 ms |
| Median loopback round trip | 824 ms | 830 ms |
| 90th percentile loopback round trip | 1,557 ms | 1,812 ms |

The median paired round-trip change was +14 ms. All four mismatches were Urdu detections with Arabic-script text. The lock produced Hindi in Devanagari for those clips. The other 52 transcripts were identical across modes. On noisy `fraud-12`, “چار ہزار روپے” became “चार हजार रुपए”. This corpus did not reproduce the reported Spanish error. Language and script agreement alone do not establish word or amount accuracy.

The four raw-auto mismatches would also have triggered the existing Urdu repair in the brain. I replayed those four through the isolated brain with no language selection. Its forced Hindi retries fixed all four and matched the locked transcripts exactly. The median brain STT time for those four legacy requests was 2,714 ms. The raw comparison measures avoiding the wrong initial decode. An additional paired brain replay hit the existing eight-second timeout once on a locked request (9,537 ms at the GPU). That timeout was outside the 112 direct benchmark requests.

<details><summary>Per-recording loopback round trips in milliseconds</summary>

Each cell shows auto / locked for the same WAV. An asterisk marks a raw-auto language and script mismatch.

| Recording | Clean | Babble |
|---|---:|---:|
| `en-00000da4b2da194ac31f6d1466d2ceb4823bdc263efa81004ee89464` | 709 / 751 | 545 / 773 |
| `en-0000187289951616e63a258bed0d0e6c83e83c0ebd7587de8b85185a` | 603 / 579 | 515 / 534 |
| `en-00002db7ba91fd73618bebcc11a3440f1202fa4c66a5d6422292a905` | 623 / 591 | 483 / 410 |
| `en-0000381573d407fe83934438efd5d2c0727766e4e14a79eca4aeb7f6` | 597 / 576 | 561 / 523 |
| `hi-10015817292782645020` | 1883 / 1812 | 1925 / 2009 |
| `hi-10069289676238419279` | 1743 / 2340 | 1880 / 2098 |
| `hi-10135688561274120767` | 961 / 1346 * | 1158 / 1741 * |
| `hi-10245365873747218908` | 2757 / 4323 | 1557 / 2577 * |
| `fraud-01` | 720 / 738 | 1089 / 852 |
| `fraud-02` | 668 / 652 | 690 / 668 |
| `fraud-03` | 1059 / 980 | 929 / 924 |
| `fraud-04` | 855 / 832 | 850 / 828 |
| `fraud-05` | 629 / 653 | 624 / 642 |
| `fraud-06` | 617 / 631 | 617 / 643 |
| `fraud-07` | 1188 / 1164 | 1122 / 1171 |
| `fraud-08` | 839 / 888 | 1201 / 1059 |
| `fraud-09` | 751 / 801 | 734 / 803 |
| `fraud-10` | 657 / 678 | 736 / 660 |
| `fraud-11` | 907 / 1424 | 809 / 1142 |
| `fraud-12` | 944 / 1167 | 710 / 1089 * |
| `fraud-13` | 622 / 599 | 588 / 592 |
| `fraud-14` | 609 / 607 | 601 / 596 |
| `fraud-15` | 948 / 946 | 940 / 935 |
| `fraud-16` | 1373 / 1386 | 1263 / 1351 |
| `fraud-17` | 632 / 726 | 667 / 681 |
| `fraud-18` | 913 / 758 | 673 / 685 |
| `fraud-19` | 1290 / 1138 | 1316 / 1235 |
| `fraud-20` | 1168 / 1195 | 1126 / 1362 |

</details>

## Verification

- `node --test brain/` passed 95 tests. The local STT Python suite passed four. These cover in-set retention, an out-of-set highest score, single-language forcing, and the bounded Arabic-script retry.
- `npx tsc --noEmit -p .`, serial Vitest with a 30-second test timeout (535 tests in 46 files), and `npm run build` passed. The coverage includes defaults, persistence, Web Speech's primary locale, TTS routing, and a recording through the site proxy and brain transcriber into the Whisper query.
- Chrome at 390×844 opened the picker, accepted a keyboard change to Hindi first and English second, and retained the pair after reload. The microphone fixture was an English FLEURS recording. The browser sent `hi,en` to the real site STT handler, which reached the isolated brain and GPU and returned English. The call body also carried `hi,en`. A local model fixture confirmed the repair and streamed reply prompts both named Hindi and English. At 360×640 all seven choices and Save fit in the guided picker without scrolling, and its Speaking / Change control reopened it.
- A separate real-GPU check forced each of the seven language codes in turn. All seven returned the requested code. With English audio and a Tamil–Telugu mask, the decoder selected Tamil. This probes exclusion of an otherwise winning English token. The audio contained no Tamil or Telugu ground truth.

## Merge notes

The local test app used 5415, the brain used 8815 and STT used 8825. All three listeners were closed by PID after verification. Production services were left running. The branch is local.

| Area | Changed paths |
|---|---|
| Brain STT and request validation | `brain/local_stt.py`, `brain/stt.mjs`, `brain/server.mjs`, `brain/speechLanguages.mjs` |
| Reply and repair prompts | `brain/brain.mjs`, `brain/call.mjs`, `brain/repair.mjs` |
| Picker and entry controls | `prototype/src/App.tsx`, `prototype/src/screens/{LanguageSheet,CallScreen,ChatScreen}.tsx`, `prototype/src/lib/speechLanguages.ts` |
| Browser transport and playback | `prototype/src/lib/{brain,call,speech,voice,whisper}.ts`, `prototype/api/{stt,tts}.ts` |
| Tests | `brain/{brain.test.mjs,stt.test.mjs,test_local_stt.py}`, `prototype/api/{stt-languages,tts}.test.ts`, `prototype/src/lib/{speech,speechLanguages}.test.ts` |
| Report | `harness/LANG_LOCK.md` |

The shared call and mission wiring changes are confined to the streamed prompt, picker entry points and speech settings. The extractor, case rules and mission engine have no changes. The coordinator owns merging, shipping the app and restarting the production STT process from the merged tree.

The phone check used desktop Chrome with a synthetic microphone and mobile viewports. Physical Android and iPhone microphones, screen readers, real model replies, live voice synthesis and the hosted Kaggle fallback were outside this verification. The regional-language token checks test decoder configuration. Native regional-language speech accuracy needs its own recordings.
