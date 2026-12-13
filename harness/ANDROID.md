# Turant for Android

Install [the debug APK](../dist-apk/turant-debug.apk) on Android 8.0 (API 26) or newer. Connect the phone, authorize USB debugging, and run this command from the repository root.

```powershell
adb install -r dist-apk/turant-debug.apk
```

Alternatively, transfer the APK to the phone, open it, and allow that file manager to install the app if Android asks. The app opens the live Turant report at `https://turant-app.vercel.app/report`. The native evidence controls require the web changes on this branch to reach that site. Until then the installed app loads the existing report. For local testing before a web release, use the separate proof build below.

## What the person can do

- Open **Review payment evidence and reporting steps → Find the debit SMS**. Turant explains inbox access before Android asks for permission. The default search covers three days. It returns the newest 20 matching bank debit alerts at most. The bridge accepts a lookback of 1–30 days. Declining leaves paste available.
- Select one alert. The ordinary evidence parser extracts the payment locally. **Show source** identifies the bank SMS. The SMS receipt time is stored separately from any transaction time printed in the message. The person reviews the row, chooses whether to dispute it, and taps **Confirm case details** to save it to the existing on-device case.
- Tap **Call 1930**, or choose a bank and open its listed fraud line. The Android dialer displays the number and waits for a separate press of its call button. The APK takes its allowlist from the same sourced helpline directory as the website. The bank selector lists banks with a fraud-specific number.
- Share a text alert or receipt to **Turant** from another app. Open evidence review and choose the shared item. Text goes through the pasted-alert parser. A shared PNG or JPEG up to 1.5 MB opens in the existing receipt preview. Sending that image for AI reading requires a separate tap. Pending shares stay in activity memory until used or dismissed.
- Open a confirmed dispute packet and tap **Share document**. The existing case-revision guard runs before the Android chooser opens. The person selects a destination.
- Use Back for WebView history. External web links open with the device browser. When the main report cannot load, Android offers **Retry** and **Open dialer for 1930**.

## Permissions and trust

| Manifest permission | Use |
| --- | --- |
| INTERNET | Load the report and support its existing online features. |
| RECORD_AUDIO | Requested when the Turant page asks to use the microphone. The native grant covers audio capture for the trusted origin only. |
| MODIFY_AUDIO_SETTINGS | Android WebView needs this normal install-time permission to select an audio input after the person grants microphone access. |
| READ_SMS | Requested after the explanation. The native reader queries the inbox, filters locally, and returns candidates to the trusted page. The case receives only the selected alert’s parsed evidence. Paste and incoming text shares work without inbox permission. |

The packaged manifest contains these four permissions. Dialing uses Android’s `ACTION_DIAL`. The native SMS reader has no upload path. An incoming image uses the read grant for the shared item. The page gets a versioned `window.TurantAndroid` facade in the trusted main frame. Every asynchronous request checks a per-document capability and the current WebView origin. Navigation invalidates the capability, including for pending permission and inbox responses.

## Build and verification

Build from `android/` with JDK 17, Android SDK platform 36, and the checked-in wrapper.

```powershell
.\gradlew.bat --max-workers=2 assembleDebug testDebugUnitTest
```

The distributable is `C:\Users\shubh\Projects\bfb-android\dist-apk\turant-debug.apk`. The wrapper build generates `android/app/build/outputs/apk/debug/app-debug.apk`.

The signed debug APK is 903,377 bytes. Its SHA-256 is `978881d151c8798eaec6f6baec9b62423600ec58cad89898331f729d76a2eef1`. Android’s `apksigner verify` passed, the distributed copy matched the wrapper output byte for byte, and the packaged bank directory matched the web directory.

All 72 brain tests, 488 Vitest tests in 38 files, and three Kotlin tests passed. TypeScript type checking and the Vite production build also passed. The Kotlin tests cover SMS filtering, allowed dial numbers, and exact origins. The web fixtures exercise HDFC, SBI, ICICI, Axis, Kotak and PNB alerts, Indian amount grouping and paise, numeric and named-month dates, leading-zero references, and masked account or card digits.

Emulator evidence comes from the dedicated API 36 Google APIs AVD, `turant-lane-a-api36`. The installed live-origin app loaded the published report. For controls awaiting web integration, a second application ID, `in.turant.app.proof`, used the same native code and this branch’s locally built website. The proof APK trusts `http://localhost:5401` through an emulator-specific `adb reverse tcp:5401 tcp:5401`. Only the proof variant enables WebView debugging and loopback cleartext. To reproduce, build the prototype, serve its `dist/` on host loopback port 5401 with SPA fallback for `/report`, run `assembleProof`, and install `app/build/outputs/apk/proof/app-proof.apk`.

| Check | Observed result |
| --- | --- |
| Live-origin launch | [The installed shell loaded the report](android-shots/01-live-report.png). The screenshot shows the site’s assistant-offline state. |
| Microphone | Tapping **Tap to speak** in the local report opened the [Android microphone prompt](android-shots/02-mic-permission.png). After the grant, the final build returned an active, live, single-channel audio track through WebView. The check then stopped the track. |
| SMS permission | The [in-app explanation](android-shots/03-sms-explanation.png) appeared first. Denying Android permission displayed the paste fallback. A subsequent grant enabled search. |
| SMS → saved case | `adb emu sms send` delivered a fictional `XX-HDFCBK` alert. [The candidate list](android-shots/04-sms-candidates.png) showed it. [The imported row](android-shots/05-imported-row.png) showed ₹12,345.67, HDFC Bank, UPI, 13-12-26 09:14, and UTR 000000000123. Confirming the dispute and reloading restored version 1 with ₹12,345.67 outstanding. |
| Dialer | The in-app button opened [the system dialer with 1930 filled in](android-shots/06-dialer-1930.png). Selecting HDFC also opened the dialer with the directory digits 18001600. Both checks stopped before placing a call. |
| Text share target | Android delivered a synthetic SBI alert through `ACTION_SEND text/plain`. [The shared alert preview](android-shots/07-incoming-share.png) required a tap to add it. The resulting pending row showed ₹321.50 and RRN 000000000321. |
| Image share target | A granted Android content URI carrying a PNG with the generic `image/*` MIME type opened the [receipt preview and consent screen](android-shots/08-receipt-consent.png). The image stayed local during this check. |
| Dispute packet | Sharing the confirmed HDFC letter opened Android’s chooser, verified by its foreground activity. [The packet recorded the handoff request](android-shots/09-packet-share.png). The check ended without choosing a recipient. |
| Cold offline and retry | A fresh install with airplane mode enabled and Wi-Fi off displayed [the native offline screen](android-shots/10-cold-offline.png). After connectivity returned, **Retry** [loaded the live report](android-shots/11-retry.png). |
| Navigation | Android Back restored `/report` from a same-origin history entry. Following a link to a different loopback origin in the proof build brought Chrome to the foreground. |

## Web files for integration

- `prototype/src/lib/native.ts` — versioned typed bridge, browser fallbacks and selected SMS provenance.
- `prototype/src/lib/native.test.ts` — wrappers, Indian debit fixtures and reconciliation checks.
- `prototype/src/lib/evidence.ts` — yearless named-month dates and masked card suffixes in the shared parser.
- `prototype/src/lib/mission.ts` — SMS evidence source kind.
- `prototype/src/components/AndroidEvidence.tsx` — app-only SMS selection, dial actions and incoming-share review.
- `prototype/src/components/EvidenceReview.tsx` — mounts the app-only controls on the existing draft ledger.
- `prototype/src/components/EvidenceImage.tsx` — accepts an initial shared file in the existing consent flow.
- `prototype/src/components/FilingPacket.tsx` — opens the native chooser through the existing revision-checked handoff.

The API 36 emulator initially timed out while starting its phone service. The SMS and dialer checks above ran after the simulated SIM loaded. The dedicated emulator and its loopback test server were shut down by PID after verification.

Physical phone audio quality, real bank messages and carrier-specific senders, and remote AI reading of a real receipt remain unverified. The emulator used synthetic evidence. SMS search is tap-driven. Devices or installers that withhold inbox access can use the paste or share routes.
