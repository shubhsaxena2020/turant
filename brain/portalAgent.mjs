import { openPortal, PortalPause, photograph, captchaImage, loginStage, acceptTerms, requestOtp, relayOtp, relayCaptcha, fillComplaint, readConfirmation } from './portalBrowser.mjs';

const MAX_AGE = 20 * 60_000;
const phases = {
  opening: 'Opening the complaint entry',
  terms: 'Read the complaint terms in the laptop browser before accepting.',
  phone: 'Enter your own mobile number to request the portal OTP.',
  otp: 'Type the code from your own phone here. Keep it out of voice and chat.',
  captcha: 'Read the captcha in the live view and enter your answer.',
  filling: 'Filling the complaint from the reviewed case',
  preview: 'Review every payment on the laptop. The final Submit is yours.',
  complete: 'The portal displayed an acknowledgement.',
  stuck: 'Check the screenshot. Complete the unfamiliar field or step on the laptop, then check again here.',
};
const validToken = value => typeof value === 'string' && /^[\da-f]{64}$/.test(value);
const isObject = x => !!x && typeof x === 'object' && !Array.isArray(x);
const exactKeys = (x, keys) => isObject(x) && Object.keys(x).every(k => keys.includes(k));
const short = (x, n) => typeof x === 'string' && x.length <= n;
function validDraft(d) {
  return exactKeys(d, ['story','time','suspectPhone','rows']) && short(d.story, 6000) && short(d.time, 100)
    && short(d.suspectPhone, 24) && Array.isArray(d.rows) && d.rows.length > 0 && d.rows.length <= 20
    && d.rows.every(r => exactKeys(r, ['bank','amount','reference','date']) && short(r.bank,150) && short(r.date,100)
      && typeof r.reference === 'string' && /^(?:\d{12})?$/.test(r.reference)
      && typeof r.amount === 'string' && /^\d{1,14}(?:\.\d{1,2})?$/.test(r.amount) && Number(r.amount) > 0);
}

const result = (status, body) => ({ status, body });
const refused = (status, error) => result(status, { error });

export function portalAgent({ launch = openPortal, liveEnabled = process.env.TURANT_PORTAL_LIVE === '1' && process.env.NODE_ENV !== 'test' && !process.argv.includes('--demo'), now = Date.now } = {}) {
  let active, lastLiveStart = -Infinity;
  const removed = new Map();
  const view = s => ({ mode: s.mode, rev: s.rev, phase: s.phase, seq: s.seq, message: s.message,
    busy: !!s.busy, image: s.image, captchaImage: s.phase === 'captcha' ? s.challenge : null,
    audit: s.audit.slice(), ...(s.reference && { reference: s.reference }) });
  function log(s, message) {
    s.audit.push({ at: new Date(now()).toISOString(), message });
    if (s.audit.length > 200) s.audit.shift();
  }
  function step(s, phase, message = phases[phase]) {
    s.phase = phase; s.message = message; s.seq++; log(s, message);
  }
  async function close(s) {
    if (active !== s) return;
    clearTimeout(s.timer);
    removed.set(s.token, now());
    for (const [key, time] of removed) if (time < now() - MAX_AGE) removed.delete(key);
    // Block new launches until the old context (including an in-flight launch) has closed.
    s.closed = true;
    s.image = null; s.challenge = null; s.mobile = null; s.draft = null; s.audit = [];
    try { await (await s.browser)?.close(); } finally { if (active === s) active = undefined; }
  }
  async function capture(s) {
    if (!s.page || s.closed) return;
    // A failed screenshot must never leave an earlier form presented as the current page.
    const image = await photograph(s.page, s.mode, !s.formStarted).catch(() => null);
    s.challenge = s.phase === 'captcha' ? await captchaImage(s.page, s.mode).catch(() => null) : null;
    if (!s.closed) { s.image = image; s.lastPhoto = now(); }
  }
  async function run(s, task) {
    s.busy = true; s.seq++;
    try { await task(); }
    catch (error) {
      if (!s.closed) step(s, 'stuck', error instanceof PortalPause ? error.message : s.page ? phases.stuck : 'The laptop browser could not open. End this session and check its Chromium installation.');
    } finally {
      await capture(s);
      s.busy = false;
    }
  }
  async function fill(s) {
    step(s, 'filling');
    await fillComplaint(s.page, s.mode, s.draft, async title => {
      if (s.closed) throw Error();
      s.message = /^(?:Opening|Filling) /.test(title) ? title : 'Verified ' + title;
      log(s, s.message);
      await capture(s);
    }, s.progress);
    step(s, 'preview', s.mode === 'sim' ? 'Practice complete. Review the preview on your phone. Rehearsal ends here.' : phases.preview);
  }
  async function handle(b) {
    if (!isObject(b) || !validToken(b.token)) return refused(400, 'Invalid session request.');
    if (b.action === 'start') {
      if (!exactKeys(b, ['action','token','mode','rev','draft','confirmed']) || b.confirmed !== true
        || !['sim','live'].includes(b.mode) || !Number.isSafeInteger(b.rev) || b.rev < 1 || !validDraft(b.draft)) return refused(400, 'Review the payment details first.');
      if (b.mode === 'live' && !liveEnabled) return refused(403, 'Live portal access is disabled on this laptop.');
      if (removed.has(b.token)) return refused(410, 'Session ended.');
      if (active?.token === b.token && !active.closed) {
        if (b.rev !== active.rev || b.mode !== active.mode) return refused(409, 'This session belongs to another draft.');
        return result(200, view(active));
      }
      if (active) return refused(409, 'The laptop already has an open portal session.');
      if (b.mode === 'live' && now() - lastLiveStart < 60_000) return refused(429, 'Wait a minute before opening the portal again.');
      if (b.mode === 'live') lastLiveStart = now();
      const s = { token: b.token, draft: b.draft, mode: b.mode, rev: b.rev, seq: 0, image: null, audit: [], lastPhoto: 0, progress: {} };
      active = s;
      s.timer = setTimeout(() => void close(s).catch(() => {}), MAX_AGE);
      s.timer.unref();
      step(s, 'opening');
      s.browser = Promise.resolve().then(() => launch(s.mode));
      void run(s, async () => {
        const browser = await s.browser;
        if (s.closed) return;
        s.page = browser.page;
        if (!browser.entryReady) throw Error();
        step(s, 'terms');
      });
      return result(202, view(s));
    }
    const s = active;
    if (!s || s.closed || b.token !== s.token) return refused(404, 'Session expired or ended.');
    if (b.action === 'stop') {
      await close(s).catch(() => {});
      return result(200, { ended: true });
    }
    if (b.action === 'status') {
      if (!s.busy && !s.reading && now() - s.lastPhoto >= 2500 && s.page) {
        s.reading = true;
        try {
          if (s.phase === 'preview' && s.mode === 'live') {
            const reference = await readConfirmation(s.page, s.mode);
            if (reference) { s.reference = reference; step(s, 'complete'); }
          }
          await capture(s);
        } catch { s.image = null; }
        finally { s.reading = false; }
      }
      return result(200, view(s));
    }
    if (s.busy || s.seq !== b.seq || !s.page) return refused(409, 'The portal step changed. Check the live view.');
    const allowed = { terms: 'accept', phone: 'requestOtp', otp: 'otp', captcha: 'captcha', stuck: 'resume' };
    if (!Object.hasOwn(allowed, s.phase) || allowed[s.phase] !== b.action || b.confirmed !== true || !exactKeys(b, ['action','token','seq','confirmed','value'])) return refused(409, 'Unavailable at this step.');
    const value = b.value;
    if ((b.action === 'requestOtp' && !(typeof value === 'string' && /^[6-9]\d{9}$/.test(value)))
      || (b.action === 'otp' && !(typeof value === 'string' && /^\d{4,8}$/.test(value)))
      || (b.action === 'captcha' && !(short(value, 24) && /^[^\s\r\n]{1,24}$/.test(value)))) return refused(400, 'Check the value you entered.');
    if (b.action === 'requestOtp' && s.mode === 'live') {
      if (now() - (s.lastOtp ?? -Infinity) < 60000) return refused(429, 'Wait a minute before requesting another OTP.');
      s.lastOtp = now();
    }
    void run(s, async () => {
      switch (b.action) {
        case 'accept':
          await acceptTerms(s.page, s.mode);
          step(s, 'phone'); break;
        case 'requestOtp':
          await requestOtp(s.page, s.mode, value);
          s.mobile = value;
          step(s, 'otp', s.mode === 'sim' ? 'Enter a practice code of your choice (4–8 digits). No SMS is sent.' : phases.otp); break;
        case 'otp':
          await relayOtp(s.page, s.mode, value);
          step(s, 'captcha'); break;
        case 'captcha':
          await relayCaptcha(s.page, s.mode, value, s.mobile);
          s.formStarted = true;
          await fill(s); break;
        case 'resume':
          // Re-detect the public login. A retry never sends another SMS on its own.
          {
            const at = await loginStage(s.page, s.mode);
            if (at) { step(s, at === 'otp' && !s.mobile ? 'phone' : at); break; }
          }
          if (!s.mobile) throw Error();
          s.formStarted = true;
          await fill(s); break;
      }
    });
    return result(202, view(s));
  }
  return { handle };
}

const service = portalAgent();
export async function portalRoute(req, res, { secretOk, send, allowed }) {
  if (req.method !== 'POST') return send(res, 405, { error: 'Use POST.' });
  if (!secretOk(req.headers['x-turant-key'])) return send(res, 401, { error: 'Unauthorised.' });
  let bytes = 0;
  const chunks = [];
  try {
    for await (const chunk of req) {
      bytes += chunk.length;
      if (bytes > 24000) return send(res, 413, { error: 'Request too large.' });
      chunks.push(chunk);
    }
    const body = JSON.parse(Buffer.concat(chunks).toString('utf8'));
    if (body?.action === 'start' && !allowed(String(req.headers['x-client-ip'] ?? 'unknown').slice(0,64))) return send(res,429,{ error: 'Slow down.' });
    const out = await service.handle(body);
    return send(res, out.status, out.body);
  } catch { return send(res, 400, { error: 'Invalid portal request.' }); }
}

