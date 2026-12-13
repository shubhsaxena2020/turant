// Run from the repo root after npm ci --prefix brain/comms. No PSTN transport exists in this gate.
// Optional --asr-python <python> uses the laptop's installed offline Whisper model over stdin.
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { createHmac, randomBytes } from 'node:crypto';
import { createRequire } from 'node:module';
import { spawn } from 'node:child_process';
import { createInterface } from 'node:readline';
import { once } from 'node:events';
import { setTimeout as delay } from 'node:timers/promises';
import { fixtureAudio, holdMusic, navigateIvr } from '../brain/comms/ivr.mjs';
import { twilioPhone } from '../brain/comms/phone.mjs';

const WebSocket = createRequire(new URL('../brain/comms/package.json', import.meta.url))('ws');
const account = 'AC' + 'a'.repeat(32), sid = 'CA' + 'b'.repeat(32), ingressKey = randomBytes(32).toString('hex');
const config = { sid: account, token: randomBytes(32).toString('hex'), from: '+999000000001', asrKey: 'fixture',
  base: 'https://voice.invalid', asr: 'http://unused.invalid/stt', media: 'wss://media.invalid' };
const own = '+999000000002';
const remote = '+999000000003';
config.pairs = [{ number: own }];
config.demo = false;
const python = process.argv[2] === '--asr-python' ? process.argv[3] : null;
const server = createServer();
const port = Number(process.env.TURANT_GATE_BRAIN_PORT || 8813);
let worker, lines, socket, connected = false, ended = false;
const commands = [], transcripts = [];
const fakeAnswers = ['For English press one.', 'For a representative press three.', 'Please hold.', '', 'Hello. How can I help you?'];

function playMedia(xml, clips) {
  const path = new URL(/<Stream url="([^"]+)"/.exec(xml)[1]).pathname;
  const signature = createHmac('sha1', config.token).update('https://media.invalid' + path).digest('base64');
  socket?.close();
  socket = new WebSocket('ws://127.0.0.1:' + port + path, { headers: { 'x-turant-key': ingressKey, 'x-twilio-signature': signature } });
  const connection = socket;
  connection.on('open', async () => {
    const streamSid = 'fixture-stream';
    connection.send(JSON.stringify({ event: 'start', streamSid, start: { callSid: sid, accountSid: account, mediaFormat: { encoding: 'audio/x-mulaw', sampleRate: 8000 } } }));
    for (const clip of clips) {
      const audio = Buffer.concat([clip, Buffer.alloc(4800, 255)]);
      for (let i = 0; i < audio.length; i += 160) {
        if (connection.readyState !== WebSocket.OPEN) return;
        connection.send(JSON.stringify({ event: 'media', streamSid, media: {
          track: 'inbound', payload: audio.subarray(i, i + 160).toString('base64') } }));
        await delay(20);
      }
    }
  });
}

async function refuseHandshake(xml, headers) {
  const path = new URL(/<Stream url="([^"]+)"/.exec(xml)[1]).pathname;
  const client = new WebSocket('ws://127.0.0.1:' + port + path, { headers, handshakeTimeout: 2500 });
  await new Promise((resolve, reject) => {
    client.once('open', () => { client.close(); reject(Error('Unauthorized media upgrade was accepted.')); });
    client.once('error', resolve);
  });
}

async function mockRequest(url, init) {
  if (url === config.asr + '?lang=en') {
    assert.equal(init.body.toString('ascii', 0, 4), 'RIFF');
    let text;
    if (worker) {
      worker.stdin.write(init.body.toString('base64') + '\n');
      const line = await lines.next();
      if (line.done) throw new Error('Offline recognizer exited.');
      text = JSON.parse(line.value);
    } else text = fakeAnswers[transcripts.length];
    transcripts.push(text);
    return Response.json({ text });
  }
  assert.ok(url.startsWith(config.base + '/'), 'Only the in-process REST double is allowed');
  const fields = init.body, xml = fields?.get('Twiml') ?? '';
  if (fields?.has('To')) {
    assert.equal(fields.get('To'), remote);
    await refuseHandshake(xml, { 'x-turant-key': ingressKey, 'x-twilio-signature': 'invalid' });
    const publicUrl = /<Stream url="([^"]+)"/.exec(xml)[1].replace('wss:', 'https:');
    await refuseHandshake(xml, { 'x-twilio-signature': createHmac('sha1', config.token).update(publicUrl).digest('base64') });
    playMedia(xml, [fixtureAudio.language]);
    return Response.json({ sid });
  }
  if (xml.includes('<Play digits=')) {
    const key = /digits="([0-9])"/.exec(xml)[1]; commands.push(key);
    if (key === '1') playMedia(xml, [fixtureAudio.support]);
    else { assert.equal(key, '3'); playMedia(xml, [fixtureAudio.hold, holdMusic, fixtureAudio.human]); }
    return Response.json({ sid });
  }
  if (xml.includes('<Dial ')) {
    assert.ok(xml.includes('<Number>' + own + '</Number>')); connected = true;
    socket.close(); return Response.json({ sid });
  }
  if (url.includes('ParentCallSid=')) return Response.json({ calls: [{ parent_call_sid: sid, to: own, status: 'completed', duration: '2' }] });
  assert.ok(url.endsWith('/' + sid + '.json')); ended = true;
  return Response.json({ status: 'completed' });
}

try {
  if (python) {
    worker = spawn(python, ['-B','-u','-c', [
      'import base64, json, sys', 'sys.path.insert(0, "brain")', 'import local_stt as stt',
      'stt.pipe, _ = stt.load_model()', 'print("ready",flush=True)',
      'for line in sys.stdin:', '    audio=stt.pcm16k(base64.b64decode(line))', '    print(json.dumps(stt.transcribe(audio,"en","")[0]),flush=True)',
    ].join('\n')], { windowsHide: true, stdio: ['pipe','pipe','inherit'] });
    lines = createInterface({ input: worker.stdout })[Symbol.asyncIterator]();
    let out;
    do { out = await lines.next(); if (out.done) throw Error('Offline ASR unavailable.'); } while (out.value !== 'ready');
  }
  const provider = twilioPhone(config, mockRequest);
  provider.attach(server, key => key === ingressKey);
  server.listen(port, '127.0.0.1'); await once(server, 'listening');
  const phases = [];
  await navigateIvr(provider, { own, to: remote }, state => phases.push(state), AbortSignal.timeout(90000));
  console.log(JSON.stringify({ transport: 'mock REST + signed loopback WebSockets', asr: python ? 'offline Whisper' : 'fixture transcripts', transcripts, commands, phases }));
  assert.deepEqual(commands, ['1','3']); assert.ok(connected && ended);
  assert.deepEqual(phases, ['listening','menu','menu','holding','human','bridging','bridged','finished']);
} finally {
  socket?.terminate(); server.close(); worker?.stdin.end(); worker?.kill();
}
