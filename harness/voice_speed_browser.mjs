// Inject only into the isolated synthetic microphone benchmark. Times use the page clock.
export function measureAnswerStages() {
  const trace = window.__answerStages = { timeOrigin: performance.timeOrigin, requests: [], decodes: [], outputs: [], device: [] };
  const fetch = window.fetch.bind(window);
  window.fetch = async (input, options) => {
    const url = new URL(input instanceof Request ? input.url : input, location.href);
    if (url.pathname !== '/api/tts' && !url.pathname.startsWith('/voices/')) return fetch(input, options);
    const entry = { text: url.searchParams.get('t') ?? url.pathname, start: performance.now() };
    trace.requests.push(entry);
    try {
      const response = await fetch(input, options);
      entry.status = response.status;
      return response;
    } finally { entry.headers = performance.now(); }
  };
  if (window.AudioContext) {
    const payloads = new WeakMap(), decoded = new WeakMap();
    const gains = new WeakMap(), branches = new WeakMap();
    const bytes = Response.prototype.arrayBuffer;
    Response.prototype.arrayBuffer = async function () {
      const data = await bytes.call(this);
      if (this.url) {
        const url = new URL(this.url);
        if (url.pathname.startsWith('/voices/')) payloads.set(data, url.pathname);
      }
      return data;
    };
    const decode = AudioContext.prototype.decodeAudioData;
    AudioContext.prototype.decodeAudioData = function (...args) {
      const entry = { start: performance.now(), bytes: args[0].byteLength };
      trace.decodes.push(entry);
      return decode.apply(this, args).then(buffer => {
        const asset = payloads.get(args[0]);
        if (asset) { entry.asset = asset; decoded.set(buffer, asset); }
        return buffer;
      }).finally(() => { entry.end = performance.now(); });
    };
    // One gain per scheduled speech buffer. Observe actual non-silent frames on
    // that output branch, independently of the app's wall-clock start event.
    const connect = AudioNode.prototype.connect;
    AudioNode.prototype.connect = function (dest, ...args) {
      const result = connect.call(this, dest, ...args);
      if (this instanceof AudioBufferSourceNode && dest instanceof GainNode) gains.set(this, dest);
      if (!(this instanceof GainNode) || dest !== this.context.destination) return result;
      const entry = { queued: performance.now() };
      trace.outputs.push(entry);
      branches.set(this, entry);
      const probe = this.context.createAnalyser();
      probe.fftSize = 512;
      connect.call(this, probe);
      const frame = new Float32Array(probe.fftSize);
      const timer = setInterval(() => {
        probe.getFloatTimeDomainData(frame);
        if (frame.some(x => Math.abs(x) > 0.003)) entry.signal = performance.now();
        if (entry.signal || performance.now() - entry.queued > 60000) {
          clearInterval(timer);
          try { this.disconnect(probe); } catch { /* the clip already disconnected on end */ }
        }
      }, 12);
      return result;
    };
    const start = AudioBufferSourceNode.prototype.start;
    AudioBufferSourceNode.prototype.start = function (when = 0, ...args) {
      const output = branches.get(gains.get(this));
      if (output) {
        output.scheduled = performance.now() + 1000 * Math.max(0, when - this.context.currentTime);
        output.asset = decoded.get(this.buffer);
      }
      return start.call(this, when, ...args);
    };
  }
  if (window.speechSynthesis) {
    const speak = speechSynthesis.speak.bind(speechSynthesis);
    speechSynthesis.speak = utterance => {
      const entry = { text: utterance.text, lang: utterance.lang, voiceLang: utterance.voice?.lang, requested: performance.now() };
      trace.device.push(entry);
      for (const event of ['start', 'end', 'error'])
        utterance.addEventListener(event, () => { entry[event] = performance.now(); }, { once: true });
      speak(utterance);
    };
  }
}
