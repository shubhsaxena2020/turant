import { createHmac, randomUUID, timingSafeEqual } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { setTimeout as delay } from 'node:timers/promises';
import { createRequire } from 'node:module';

const directory = JSON.parse(readFileSync(new URL('../helplines.json', import.meta.url), 'utf8'));
const mobile = /^\+91[6-9]\d{9}$/;
const e164 = /^\+[1-9]\d{7,14}$/;
const personalNumber = n => typeof n === 'string' && e164.test(n) && (!n.startsWith('+91') || mobile.test(n));
const same = (a, b) => typeof a === 'string' && typeof b === 'string' && Buffer.byteLength(a) === Buffer.byteLength(b) && timingSafeEqual(Buffer.from(a), Buffer.from(b));

export function phoneSettings(env) {
  if (!env.COMMS_PHONE_PAIRINGS || !/^AC[a-f0-9]{32}$/i.test(env.TWILIO_ACCOUNT_SID ?? '') || !env.TWILIO_AUTH_TOKEN ||
    !e164.test(env.TWILIO_FROM ?? '') || !/^wss:\/\/[a-z0-9.-]+(?::\d+)?$/i.test(env.COMMS_MEDIA_ORIGIN ?? '') || !env.COMMS_ASR_KEY) return null;
  const base = env.COMMS_VOICE_API_ORIGIN || 'https://api.twilio.com';
  if (!/^https:\/\/[a-z0-9.-]+$/i.test(base)) return null;
  const asr = env.COMMS_ASR_URL;
  if (!/^http:\/\/127\.0\.0\.1:\d+\/stt$/.test(asr ?? '')) return null;
  let pairs;
  try { pairs = JSON.parse(env.COMMS_PHONE_PAIRINGS); } catch { return null; }
  if (!Array.isArray(pairs) || !pairs.length || pairs.some(p => !personalNumber(p?.number) || typeof p.key !== 'string' || p.key.length < 24)) return null;
  return { sid: env.TWILIO_ACCOUNT_SID, token: env.TWILIO_AUTH_TOKEN, from: env.TWILIO_FROM, media: env.COMMS_MEDIA_ORIGIN,
    base: new URL(base).origin, pairs, asr, asrKey: env.COMMS_ASR_KEY, demo: env.COMMS_DEMO_MODE !== 'off' };
}

export function callDestination(config, demo, { own, pairing, bank }) {
  if (!config || !personalNumber(own) || !config.pairs.some(p => p.number === own && same(p.key, pairing))) throw new Error('Enter your enrolled mobile number and phone pairing key.');
  if (config.base === 'https://api.twilio.com' && config.from.startsWith('+91') && (!demo || own.startsWith('+91'))) throw new Error('Twilio requires an international caller ID for India.');
  if (demo) return { own, to: own };
  const source = directory.entries.find(e => e.name === bank);
  const raw = (source?.fraud[0] ?? source?.care[0] ?? '').replace(/\s/g, '');
  const to = '+91' + raw.replace(/^0/, '');
  if (!e164.test(to) || raw === '1930') throw new Error('No verified support line is available for this bank.');
  if (config.base === 'https://api.twilio.com' && raw.startsWith('1800')) throw new Error('Twilio does not route Indian toll-free lines. Use the official contact directly.');
  return { own, to, source: source.url };
}

const linear = Uint16Array.from({ length: 256 }, (_, byte) => {
  const u = (~byte) & 255, x = (((u & 15) << 3) + 132) << ((u >> 4) & 7);
  return u & 128 ? 132 - x : x - 132;
});
export function wav(audio) {
  const b = Buffer.alloc(44 + audio.length * 2);
  b.write('RIFF'); b.writeUInt32LE(b.length - 8, 4); b.write('WAVEfmt ', 8); b.writeUInt32LE(16, 16);
  b.writeUInt16LE(1, 20); b.writeUInt16LE(1, 22); b.writeUInt32LE(8000, 24); b.writeUInt32LE(16000, 28);
  b.writeUInt16LE(2, 32); b.writeUInt16LE(16, 34); b.write('data', 36); b.writeUInt32LE(b.length - 44, 40);
  for (let i = 0; i < audio.length; i++) b.writeUInt16LE(linear[audio[i]], 44 + i * 2);
  return b;
}

// Segment on pauses. Bound speech, queued utterances and per-message size even for continuous music.
export function segmentAudio(ready) {
  let chunks = [], size = 0, silence = 0;
  return frame => {
    const quiet = frame.every(b => Math.min(linear[b], 65536 - linear[b]) < 220);
    if (!size && quiet) return;
    chunks.push(frame); size += frame.length; silence = quiet ? silence + frame.length : 0;
    if (silence < 4000 && size < 80000) return;
    if (size - silence >= 1600) ready(Buffer.concat(chunks));
    chunks = []; size = 0; silence = 0;
  };
}

export function twilioPhone(config, request = fetch) {
  if (!config || request === fetch && (process.env.NODE_TEST_CONTEXT || process.env.NODE_ENV === 'test')) return null;
  const streams = new Map();
  const base = config.base + '/2010-04-01/Accounts/' + config.sid + '/Calls';
  async function rest(path, fields) {
    const r = await request(base + path, { method: fields ? 'POST' : 'GET', redirect: 'error', signal: AbortSignal.timeout(8000),
      headers: { authorization: 'Basic ' + Buffer.from(config.sid + ':' + config.token).toString('base64') }, ...(fields && { body: new URLSearchParams(fields) }) });
    if (!r.ok) throw new Error('Phone provider request failed. Check the call log.');
    return r.json();
  }
  const safeSid = s => /^CA[a-f0-9]{32}$/i.test(s ?? '');
  return {
    attach(server, secretOk) {
      const { WebSocketServer } = createRequire(import.meta.url)('ws');
      const ws = new WebSocketServer({ noServer: true, maxPayload: 16384, perMessageDeflate: false });
      server.on('upgrade', (req, socket, head) => {
        const path = req.url ?? '', s = streams.get(path);
        // The founder's TLS ingress injects the brain secret on this exact path.
        // Twilio signs the public handshake URL, independently of that ingress.
        const urls = [config.media.replace('wss:', 'https:') + path, config.media + path];
        const signed = urls.some(u => same(createHmac('sha1', config.token).update(u).digest('base64'), req.headers['x-twilio-signature']));
        if (!s || !secretOk(req.headers['x-turant-key']) || !signed || s.socket) return socket.destroy();
        ws.handleUpgrade(req, socket, head, client => {
          s.socket = client;
          let started = false;
          const segment = segmentAudio(buf => {
            if (s.audio.length >= 4) { s.failed = true; client.close(); }
            else s.audio.push(buf);
          });
          client.on('error', () => { s.failed = true; });
          client.on('close', () => { s.closed = true; });
          client.on('message', data => {
            try {
              const m = JSON.parse(data);
              if (m.event === 'start') {
                if (started || !safeSid(m.start.callSid) || m.start.accountSid !== config.sid ||
                  (s.sid && s.sid !== m.start.callSid) || m.start.mediaFormat?.encoding !== 'audio/x-mulaw' || m.start.mediaFormat?.sampleRate !== 8000) throw Error();
                s.streamSid = m.streamSid; s.mediaCall = m.start.callSid; started = true;
              } else if (m.event === 'media') {
                if (!started || m.streamSid !== s.streamSid || m.media.track !== 'inbound') throw Error();
                const frame = Buffer.from(m.media.payload, 'base64');
                if (!frame.length || frame.length > 8000) throw Error();
                s.lastMediaAt = Date.now();
                segment(frame);
              }
            } catch { s.failed = true; client.close(); }
          });
        });
      });
    },
    async dial(call) {
      if (!e164.test(call.to) || !personalNumber(call.own) || !config.pairs.some(p => p.number === call.own) ||
        (config.demo !== false && call.to !== call.own)) throw new Error('Call destination is not allowed.');
      let sid, path, stream;
      function listenXml(d = '') {
        if (path) streams.delete(path);
        path = '/comms-media/' + randomUUID();
        stream = { sid, audio: [] };
        streams.set(path, stream);
        return '<Response>' + (d ? '<Play digits="' + d + '"/>' : '') + '<Connect><Stream url="' + config.media + path + '"/></Connect><Hangup/></Response>';
      }
      const update = fields => rest('/' + sid + '.json', fields);
      try {
        const r = await rest('.json', { From: config.from, To: call.to, Timeout: '25', TimeLimit: '300', Twiml: listenXml() });
        if (!safeSid(r.sid)) throw Error();
        sid = r.sid; stream.sid = sid;
      } catch { streams.delete(path); throw new Error('Call placement is unconfirmed. Check the provider call log.'); }
      return {
        async listen(signal) {
          const deadline = Date.now() + 45000;
          if (stream.failed) throw new Error('Media unavailable.');
          while (!stream.audio.length) {
            if (stream.failed || stream.closed) throw new Error('Call ended or audio unavailable.');
            if (Date.now() > deadline) {
              if (stream.mediaCall === sid && Date.now() - stream.lastMediaAt < 5000) return '';
              throw new Error('Call ended or audio unavailable.');
            }
            await delay(100, undefined, { signal });
          }
          if (stream.mediaCall !== sid) throw new Error('Media identity mismatch.');
          const r = await request(config.asr + '?lang=en', { method: 'POST', redirect: 'error', signal: AbortSignal.any([signal, AbortSignal.timeout(10000)]),
            headers: { 'content-type': 'audio/wav', 'x-key': config.asrKey }, body: wav(stream.audio.shift()) });
          if (!r.ok) throw new Error('Speech recognition unavailable.');
          const result = await r.json();
          if (typeof result.text !== 'string') throw new Error('Speech recognition unavailable.');
          return result.text;
        },
        async press(d) {
          if (!/^\d$/.test(d)) throw new Error('Invalid menu option.');
          await update({ Twiml: listenXml(d) });
        },
        async bridge(own, signal, connected) {
          if (own !== call.own || !personalNumber(own)) throw new Error('Invalid bridge.');
          streams.delete(path);
          await update({ Twiml: '<Response><Dial timeout="25" timeLimit="240" callerId="' + config.from + '"><Number>' + own + '</Number></Dial><Hangup/></Response>' });
          let joined = false;
          while (!signal.aborted) {
            const legs = await rest('.json?ParentCallSid=' + sid + '&PageSize=5');
            const child = legs.calls?.find(c => c.parent_call_sid === sid && c.to === own);
            if (!joined && (child?.status === 'in-progress' || child?.status === 'completed' && Number(child.duration) > 0)) { joined = true; connected(); }
            if (child && ['completed','failed','no-answer','canceled','busy'].includes(child.status)) {
              if (!joined) throw new Error('Your phone did not connect.');
              return;
            }
            await delay(1500, undefined, { signal });
          }
          signal.throwIfAborted();
        },
        async end() {
          streams.delete(path);
          stream.socket?.close();
          const status = (await rest('/' + sid + '.json')).status;
          if (!['completed','failed','no-answer','canceled','busy'].includes(status)) await update({ Status: 'completed' });
        },
      };
    },
  };
}
