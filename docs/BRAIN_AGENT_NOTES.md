# Running Turant with the laptop assistant

The backup app runs at **http://localhost:4400** on the laptop that runs 9Router. From the welcome page choose **Report a fraud now**. With the assistant online, the report opens in chat. Choose **Type instead** for a keyboard conversation or **Call Turant** for the voice screen. The call checks the connection again when you tap to start.

## Start the demo

1. Open 9Router on the laptop. The demo uses `cc/claude-sonnet-5-5` at `http://127.0.0.1:20128/v1` and reads `NINEROUTER_API_KEY` from the Windows user environment.
2. From the repository root, run the following in PowerShell. The dependencies in `prototype` must be installed.

   ```powershell
   cd prototype
   npm run demo
   ```

3. Wait for **Demo app** in the console. The launcher verifies a real model reply, opens a visible brain window on port 8791, builds the app and serves it on port 4400. Keep both windows open. Press Ctrl+C in the launcher console to stop its children.
4. Open the backup app on the same laptop. A hosted page needs this branch's client bundle before it can use the laptop assistant. On the hosted origin, allow Chrome's loopback/local-network permission if prompted, then use **Reconnect assistant** if the offline message remains. [Chrome's local network access guide](https://developer.chrome.com/docs/modern-web-guidance/guides/security/local-network-access)

The browser checks the site's `GET /api/chat` first. That endpoint advertises the brain shared by the site's chat and call routes. If it is unavailable, the browser probes the local `/v1/health`, then uses local `/v1/chat` or `/v1/call`. Each health request has a 1.5-second deadline. A successful route is cached for 60 seconds, an offline result for 10 seconds. If a selected route goes down, the client checks the other route. The guided report stays usable when both are unavailable.

`VITE_LOCAL_BRAIN_URL` overrides the local base URL at build time. `BRAIN_ALLOWED_ORIGINS` adds exact origins, separated by spaces or commas. The defaults include the two Turant Vercel sites, localhost on 4400 and 5400, and 127.0.0.1 on 4400. The brain binds to 127.0.0.1. The proxy routes require the existing shared secret of at least 24 characters. No network or firewall setup is part of the launcher.

## Try a case

Type “I lost 2,700 rupees from SBI yesterday at 7 pm after a fake KYC call. Please fill my report.” Review the fields labelled **from your words**. Uncheck anything incorrect before tapping **Confirm selected details**. Ask for the 1930 script, portal draft, bank letter, blocking checklist, reminder, family message or a local case save.

The portal card lets you copy individual fields and opens the official portal in a new tab. You submit the complaint there. The bank card opens a prefilled mail draft for you to address and send. Bank numbers in the checklist come from the repository's [sourced helpline table](../brain/helplines.json). An unlisted bank gets the official-app/card guidance. The calendar download contains a follow-up three days later at 10 a.m. local time. Family sharing opens the native share sheet where available, with a WhatsApp link as fallback.

## Verification

- The production build passed. The prototype suite passed **350/350** tests and `node --test brain/` passed **53/53** on Node 24.22.3.
- Direct 9Router probes returned a plain reply with `stream: false` and four native stream text chunks with `stream: true`. Calls deliver guarded sentences as NDJSON.
- Chrome 158 opened the built backup app and displayed **Assistant online**. A synthetic report produced eight selectable fields, including all six requested details. One confirmation applied them. The portal and bank cards exposed their drafts on tap. The SBI checklist displayed the sourced fraud line. The existing IndexedDB case store contained zero cases before Save and one afterwards. The downloaded `turant-follow-up.ics` contained the expected start time and event title.
- Using the built bundle served locally under an intercepted HTTPS Turant origin, Chrome showed the offline guidance when loopback access was denied. After the test granted permission, **Reconnect assistant** reached the real local health endpoint and opened chat. On the same HTTPS origin, the Call button rechecked the local health endpoint. A simulated speech transcript drove the real streamed call route, which returned an answer and a 1930 dialer card. The live Vercel deployment was left untouched.
- A real HTTP check confirmed 403 for an unlisted or missing browser origin, 204 for allowed private-network preflight, 413 above 64,000 bytes, and 429 on the 21st request inside ten minutes. The legacy chat and call routes rejected invalid credentials and returned real model replies with a temporary test secret. The global cap remains 400 requests per hour.
- The [live conversation report](../harness/BRAIN_LIVE.md) records each synthetic utterance, actual response, latency and quality assessment. The first 20-turn run passed 19 quality checks. The repeat with action tools passed 17/20, with 4.01 s median and 6.05 s p90 to final text. First streamed sentence latency was 3.10 s median and 4.93 s p90. After fixes for the three failed turns, all six turns in those conversations passed on a targeted rerun. The replies clarified the son’s involvement, answered the joke request and gave options available while the bank branch was closed.
- A literal secret check passed for the implementation diffs and all 16 production assets. The build runs after the launcher removes the 9Router key from its build environment.

Microphone recognition, audible playback, physical dialer handoff, external mail delivery, live portal submission, calendar import and sending a family message need device or recipient interaction. These were outside the live text measurements. The Vite build also emits its existing large-chunk advisory.
