import { readFileSync } from 'node:fs';
import { setTimeout as delay } from 'node:timers/promises';

const words = ['zero','one','two','three','four','five','six','seven','eight','nine'];
const digit = '(\\d|' + words.join('|') + ')';
const safeRoute = '(?:English|(?:a |an |our )?(?:customer service representative|customer care executive|representative|support agent|human agent|operator|agent)|lost or stolen cards|fraud reporting|card services)';
const routeIntro = '(?:for|to (?:speak|connect) (?:to|with)) ';
const before = new RegExp('\\b' + routeIntro + '(' + safeRoute + ')\\s*[,:-]?\\s*(?:please )?press ' + digit + '\\b', 'ig');
const after = new RegExp('\\bpress ' + digit + '\\s+' + routeIntro + '(' + safeRoute + ')\\b', 'ig');
const sensitive = /\b(?:pin|password|otp|one.time|card number|account number|cvv|authori[sz]e|confirm (?:the |your )?(?:block|payment|transfer))\b/i;
const quiet = s => !/[\p{L}\p{N}]/u.test(s) || /^(?:\[(?:hold )?music\]|\((?:hold )?music\)|music)[.!]?$/i.test(s.trim());

export function menuDecision(heard) {
  const s = heard.trim();
  if (quiet(s)) return { kind: 'wait' };
  if (sensitive.test(s)) return { kind: 'stop' };
  const options = [...Array.from(s.matchAll(before), m => [m[1], m[2]]), ...Array.from(s.matchAll(after), m => [m[2], m[1]])];
  options.sort((a, b) => Number(/english/i.test(a[0])) - Number(/english/i.test(b[0])));
  if (options.length) {
    const value = options[0][1].toLowerCase();
    return { kind: 'press', digit: /^\d$/.test(value) ? value : String(words.indexOf(value)) };
  }
  if (/\b(?:press|enter|select|leave a message|after the (?:tone|beep))\b/i.test(s)) return { kind: 'stop' };
  if (/\b(?:on hold|please hold|please stay on the line|all (?:our )?agents are busy|in (?:the )?queue)\b/i.test(s)) return { kind: 'hold' };
  if (/\b(?:hello|good (?:morning|afternoon)|my name is|this is .+ speaking)\b/i.test(s) && /\bhow (?:can|may) I (?:help|assist)\b/i.test(s)) return { kind: 'human' };
  return { kind: s ? 'stop' : 'wait' };
}

// Transport contract: dial opens one leg; listen returns recognized inbound speech.
// No arbitrary keypad entry, account details or case text ever go down the line.
export async function navigateIvr(provider, call, emit, signal) {
  let menus = 0, holding = false, partial = [];
  signal.throwIfAborted();
  const leg = await provider.dial(call, signal);
  try {
    signal.throwIfAborted();
    emit('listening', 'Listening for the support menu.');
    for (;;) {
      signal.throwIfAborted();
      const heard = await leg.listen(signal);
      signal.throwIfAborted();
      if (quiet(heard)) continue;
      partial.push(heard.slice(0, 700));
      const prompt = partial.join(' ');
      const decision = menuDecision(prompt);
      // A pause after "Welcome", one menu choice, or a first name can split
      // a prompt. Listen for the rest without sending a digit or starting a bridge.
      if (decision.kind === 'stop' && !sensitive.test(prompt) && partial.length < 4) continue;
      partial = [];
      if (holding && decision.kind === 'stop' && !sensitive.test(prompt) && !/\b(?:press|enter|select)\b/i.test(prompt)) continue;
      if (decision.kind === 'wait') continue;
      if (decision.kind === 'hold') {
        if (!holding) emit('holding', 'On hold for a support representative.');
        holding = true;
      } else if (decision.kind === 'press' && ++menus <= 5) {
        emit('menu', 'Selected menu option ' + decision.digit + '.');
        await leg.press(decision.digit);
      } else if (decision.kind === 'human') {
        emit('human', 'Heard a representative greet the caller.');
        if (call.to === call.own && !provider.simulated) {
          emit('finished', 'Your own phone answered the demo call.');
          return;
        }
        emit('bridging', 'Connecting your phone to the representative.');
        await leg.bridge(call.own, signal, () => emit('bridged', 'Your phone connected. The case summary is on screen.'));
        emit('finished', 'The call has ended. Record the outcome with the bank.');
        return;
      } else {
        emit('stopped', 'Could not safely continue this menu. Contact the bank directly.');
        return;
      }
    }
  } finally {
    await leg.end();
  }
}

const prompts = {
  language: 'Welcome. For English press one. For other languages press two.',
  support: 'For balances press one. For a customer service representative press three.',
  hold: 'Please hold while we connect you to an agent.',
  human: 'Hello, my name is Alex. How can I help you today?',
};
export const fixtureAudio = Object.fromEntries(Object.keys(prompts).map(key =>
  [key, readFileSync(new URL('./fixtures/' + key + '.ulaw', import.meta.url))]));

// A short original, repeating two-note hold tune, in G.711 mu-law.
export const holdMusic = Buffer.from(Array.from({ length: 8000 }, (_, i) => {
  const sample = Math.round(4500 * Math.sin(2 * Math.PI * (i < 4000 ? 330 : 440) * i / 8000));
  const biased = Math.abs(sample) + 132, e = Math.max(0, Math.floor(Math.log2(biased)) - 7);
  return ~( (sample < 0 ? 128 : 0) | (e << 4) | ((biased >> (e + 3)) & 15)) & 255;
}));

// The simulator accepts only symbolic endpoints. Its recognizer identifies the
// synthesized fixture recordings exactly. Production speech uses the local ASR.
export function localIvr({ wait = 650, onAudio = () => {} } = {}) {
  return { simulated: true, async dial(call) {
    if (call.to !== 'sim:ivr' || call.own !== 'sim:person') throw new Error('Invalid simulator endpoint.');
    let state = 'language';
    return {
      async listen(signal) {
        await delay(wait, undefined, { signal });
        const audio = state === 'music' ? holdMusic : fixtureAudio[state];
        if (!audio) throw new Error('Simulator menu is unavailable.');
        onAudio(audio);
        if (state === 'hold') state = 'music';
        else if (state === 'music') state = 'human';
        return prompts[Object.keys(fixtureAudio).find(k => fixtureAudio[k].equals(audio))] ?? '';
      },
      async press(key) {
        if (state === 'language' && key === '1') state = 'support';
        else if (state === 'support' && key === '3') state = 'hold';
        else throw new Error('Unexpected simulator menu selection.');
      },
      async bridge(own, signal, connected) {
        if (state !== 'human' || own !== 'sim:person') throw new Error('Simulator bridge unavailable.');
        await delay(wait, undefined, { signal });
        connected();
        await delay(wait, undefined, { signal });
      },
      async end() { state = 'ended'; },
    };
  } };
}
