# Chat and guided speech

Lane C started at `round4` commit `16eb7866`. The local baseline used the cream-and-teal redesign. The founder’s screenshot showed an earlier dark treatment. All comparisons below use the same local report route, English interface and fictional conversation.

## What changed

1. **Avatar.** The visor shader painted a 154 × 94 dot lattice on a curved surface. The lattice produced moving interference patterns as the head turned or its drawing resolution changed. Face transitions also painted a bright sweep, and the listening rings passed through the helmet. The visor now draws continuous shapes with antialiased waveform edges and crossfades expressions. The orbit sits behind the head, transparent rings have depth writes disabled, and recording no longer resizes the drawing buffer. Adaptive quality still limits the frame rate and resolution. Maximum DPR is 1.5.
2. **Background.** A static field of sound-wave contours spans the conversation and avatar. Cream assistant messages and lilac user messages sit on ink, with ember marking the active step. The phone layout places the interactive head and tilt control beside report progress. The theme stylesheet and original SVG total about 9 KB before compression. Vite embeds the SVG in the stylesheet. The screenshots in this directory are development evidence.
3. **Scrolling.** Chat scrolled the window even though the shell owns the scrollbar. Typing also kept the full microphone and options stacked beneath the input. Chat and guided intake now use one sticky composer row for the active input mode. Options contains the hands-free setting, alternate flow and evidence link. Report cards stay in the conversation. New replies and composer resizes follow the reader at the bottom. Scrolling up preserves the current reading position. The newest bubble stays above the controls when listening begins.
4. **Long speech.** The recorder required a louder onset again after a single quiet frame. A softer second phrase could therefore look like continuing silence. Browser recognition also exhausted its restart allowance on productive sentence boundaries. The meter now retains its lower threshold across a breath and checks elapsed silence on captured audio frames. A possible returning syllable gets a second frame for confirmation. Free-form chat and the opening guided story close after 1,280 ms of measured quiet. Number and unfinished-phrase waits remain longer. Productive browser sessions retain their words across restarts. Empty restarts and restart duration remain bounded.

## Browser evidence

Playwright used one Chromium browser at a time. Counts include only complete bubbles between the navigation header and the composer in a scrollable fixture with mixed one- and two-line messages.

| Viewport | Complete messages | Typed composer | Chat comparison | Guided comparison | Avatar sequence |
| --- | ---: | ---: | --- | --- | --- |
| 1920 × 1080 | 16 | 66 px | [Before](chat-shots/before/1920x1080-chat.png) · [After](chat-shots/after/1920x1080-chat.png) | [Before](chat-shots/before/1920x1080-talk.png) · [After](chat-shots/after/1920x1080-talk.png) | [Frames](chat-shots/after/1920x1080-avatar.webp) |
| 1366 × 768 | 10 | 66 px | [Before](chat-shots/before/1366x768-chat.png) · [After](chat-shots/after/1366x768-chat.png) | [Before](chat-shots/before/1366x768-talk.png) · [After](chat-shots/after/1366x768-talk.png) | [Frames](chat-shots/after/1366x768-avatar.webp) |
| 390 × 844 | 9 | 66 px | [Before](chat-shots/before/390x844-chat.png) · [After](chat-shots/after/390x844-chat.png) | [Before](chat-shots/before/390x844-talk.png) · [After](chat-shots/after/390x844-talk.png) | [Frames](chat-shots/after/390x844-avatar.webp) |

The avatar strips show idle, listening, and three frames across 10.4 seconds of simulated speaking. The WebGL canvas remained active at all three sizes, including a DPR 2 phone viewport. Two additional samples were pixel-identical under reduced motion. [Original desktop visor and orbit](chat-shots/before/1920x1080-avatar.webp)

Wheel input over the desktop composer and a touch swipe over the phone input both scrolled the conversation. After a reply arrived, the reader stayed within 3 px of the previous position. Returning to the bottom resumed following replies. At a keyboard-sized viewport height of 400 px, the guided input retained focus and stayed above navigation while the page scrolled. The lowest measured text contrast across the tested opening-guided, chat, listening and expanded-options states was 5.66:1. [Phone listening view](chat-shots/after/390x844-listening.png)

## Speech evidence

Regression tests exercise 800 ms and 1,200 ms mid-turn pauses, a quieter continuation, a single noise spike at the deadline, and several native recognizer restarts within one utterance. Each valid sequence delivers one complete turn.

An additional browser check played the founder’s two sentences through a synthetic microphone, with 1,200 ms of digital silence between them and the second phrase at 65% amplitude. The real recorder and the running local STT delivered both sentences in each of three consecutive trials. The silence measurements at closure were 1,280, 1,323 and 1,280 ms. A separate timing run measured 1,333 ms from the audio source’s completion event to turn closure. Model transcription time comes after closure. The test intercepted the recognized result before chat delivery.

> Hey, can you hear me properly? Explain to me about yourself, what you do, how you do, and when you do it.

## Verification

- Brain completed 100 tests with zero failures.
- Prototype TypeScript passed. Vitest passed 569 tests in 51 files. The Vite production build succeeded.
- A Git merge-tree check against `pipeline` at `59e50d83` reported no conflicts. That branch’s playback-overlap checks and transcription deadlines merge alongside the chat changes.
- [Screenshot harness](chat_shots.py) captures the current view with `python harness/chat_shots.py after`. Add `--avatar-only` for the timed WebGL and reduced-motion checks. It expects the Lane C dev server on `127.0.0.1:5455` and serves fictional data inside the browser.
