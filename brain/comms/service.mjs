import { randomUUID } from 'node:crypto';
import { EventEmitter } from 'node:events';
import { googleMail, mailbox, outbox, summarizeReply } from './mail.mjs';
import { localIvr, navigateIvr } from './ivr.mjs';
import { metrics } from '../admin.mjs';
import { callDestination, phoneSettings, twilioPhone } from './phone.mjs';

const life = 24 * 3600000, reviewLife = 5 * 60000;
const validId = s => typeof s === 'string' && /^[\w-]{1,100}$/.test(s);
function requireField(value, max, message) {
  if (typeof value !== 'string' || !value.trim() || value.length > max) throw new Error(message);
  return value;
}
function sameReview(a, b) {
  return b && Object.keys(a).length === Object.keys(b).length && Object.entries(a).every(([k,v]) => b[k] === v);
}

export function communications(env = {}, deps = {}) {
  const demo = env.COMMS_DEMO_MODE !== 'off';
  const google = deps.google ?? googleMail(env);
  const config = phoneSettings(env), phone = deps.phone ?? twilioPhone(config);
  const sim = deps.sim ?? localIvr();
  const sessions = new Map(), now = deps.now ?? Date.now;
  let activeCalls = 0;
  function emit(s, j, state, message, reference) {
    const event = { id: j.id, session: s.instance, index: ++s.sequence, at: new Date(now()).toISOString(), caseId: j.caseId, rev: j.rev, bank: j.bank,
      kind: j.review.kind, provider: j.review.provider, selfOnly: j.review.to === (j.review.own ?? j.review.from),
      state, message, ...(reference && { reference }) };
    j.state = state;
    metrics.comms({ kind: j.review.kind, provider: j.review.provider, state, bank: j.bank });
    s.events.push(event); s.bus.emit('update');
  }
  function clear(j) { clearInterval(j.watch); j.controller?.abort(); }
  function prune() {
    for (const [key,s] of sessions) {
      if (now() - s.created >= life) {
        for (const j of s.jobs.values()) clear(j);
        sessions.delete(key);
      }
    }
  }
  const sweeper = setInterval(prune, 60000); sweeper.unref();
  function view(s, caseId, since) {
    return { session: s.instance, demo, google: !!google, phone: !!phone, address: s.mail?.address, simulatedAddress: s.box.address,
      cursor: s.sequence, events: s.events.filter(e => e.caseId === caseId && e.index > since) };
  }
  function watch(s, j) {
    let reading = false, attempts = 0;
    const seen = new Set();
    async function inspect() {
      if (reading) return;
      reading = true;
      try {
        const replies = await j.mail.replies(j.sent, j.review.to);
        if (!j.mail) return;
        for (const r of replies) {
          if (seen.has(r.id) || seen.size >= 12) continue;
          const summary = r.otherSender ? { message: 'Another sender replied on this thread. Check the sender and reply in Gmail.' } : summarizeReply(r.text);
          seen.add(r.id); emit(s, j, 'reply', summary.message, summary.reference);
        }
        attempts = 0;
      } catch {
        if (++attempts === 3) emit(s, j, 'watch_delayed', 'Reply checks are delayed. Check your mailbox.');
      } finally { reading = false; }
    }
    j.inspect = inspect;
    j.watch = setInterval(inspect, deps.watchMs ?? 60000); j.watch.unref();
    void inspect();
  }
  async function dispatch(sessionId, b) {
    if (!validId(sessionId) || sessionId.length < 32 || !b || typeof b !== 'object') throw new Error('Invalid communications session.');
    prune();
    let s = sessions.get(sessionId);
    if (!s) {
      if (!['status','prepare','oauth_start'].includes(b.action) || sessions.size >= 512) throw new Error('Session expired. Reopen communications.');
      s = { instance: randomUUID(), created: now(), jobs: new Map(), events: [], sequence: 0, bus: new EventEmitter(), box: outbox() };
      sessions.set(sessionId, s);
    }
    if (b.action === 'oauth_finish') {
      const pending = s.oauth;
      if (!google || !pending || pending.state !== b.state || now() > pending.expires || !b.code) throw new Error('Gmail sign-in expired.');
      delete s.oauth;
      s.connecting = pending;
      const mail = await google.finish(requireField(b.code, 4096, 'Invalid sign-in.'), pending.verifier);
      if (s.connecting !== pending) throw new Error('Gmail sign-in expired.');
      delete s.connecting;
      s.mail = mail;
      s.bus.emit('update');
      return { caseId: pending.caseId };
    }
    if (!validId(b.caseId)) throw new Error('Choose a saved recovery case.');
    if (b.action === 'disconnect') {
      for (const j of s.jobs.values()) if (j.review.provider === 'gmail') {
        clear(j); j.mail = undefined; delete j.inspect;
        if (j.state === 'review') j.expires = 0;
        else emit(s, j, 'disconnected', 'Gmail disconnected. Check future replies in your mailbox.');
      }
      delete s.mail; delete s.oauth; delete s.connecting; s.bus.emit('update');
      return view(s, b.caseId, 0);
    }
    if (b.action === 'oauth_start') {
      if (!google) throw new Error('Gmail is not configured.');
      delete s.connecting;
      s.oauth = { ...google.begin(), expires: now() + reviewLife, caseId: b.caseId };
      return { url: s.oauth.url };
    }
    if (b.action === 'status') {
      const since = Number.isSafeInteger(b.cursor) && b.cursor >= 0 && b.cursor <= s.sequence ? b.cursor : 0;
      if (b.wait === true && since === s.sequence) {
        if (s.bus.listenerCount('update') >= 6) throw new Error('Too many open activity screens.');
        await new Promise(resolve => {
          const done = () => { clearTimeout(timer); s.bus.off('update', done); resolve(); };
          const timer = setTimeout(done, 8000); s.bus.once('update', done);
        });
      }
      return view(s, b.caseId, since);
    }
    if (b.action === 'prepare') {
      if (!Number.isSafeInteger(b.rev) || b.rev < 1) throw new Error('Review a confirmed version.');
      const bank = requireField(b.bank, 100, 'Choose a bank.');
      let review, mail;
      if (b.kind === 'email' && ['outbox','gmail'].includes(b.provider)) {
        mail = b.provider === 'gmail' ? s.mail : s.box;
        if (!mail) throw new Error('Connect your Gmail account.');
        const to = mailbox(b.to);
        if ((demo || b.provider === 'outbox') && to !== mail.address) throw new Error('Use your own verified mailbox in demo mode.');
        const subject = requireField(b.subject, 240, 'Review the subject.');
        if (/[\r\n\0]/.test(subject)) throw new Error('Use a single-line subject.');
        review = { kind: b.kind, provider: b.provider, from: mail.address, to, subject, text: requireField(b.text, 24000, 'Review the full letter.') };
      } else if (b.kind === 'phone' && ['ivr','twilio'].includes(b.provider)) {
        if (b.provider === 'twilio' && !phone) throw new Error('Live phone provider is unavailable.');
        const target = b.provider === 'ivr' ? { own: 'sim:person', to: 'sim:ivr' } : callDestination(config, demo, b);
        review = { kind: b.kind, provider: b.provider, ...target };
      } else throw new Error('Choose a communications provider.');
      for (const [id,j] of s.jobs) if (j.state === 'review' && now() > j.expires) s.jobs.delete(id);
      const existing = [...s.jobs.values()].find(j => j.caseId === b.caseId && j.rev === b.rev && j.bank === bank &&
        (j.state === 'review' || j.review.kind === 'email' && !['failed','stopped'].includes(j.state)) && sameReview(j.review, review) && mail === j.mail);
      if (existing && existing.state !== 'review') throw new Error('This letter already has a send attempt. Check the activity and Sent folder.');
      if (existing) return { id: existing.id, review };
      if (s.jobs.size >= 48) throw new Error('Communications session limit reached.');
      const id = randomUUID();
      s.jobs.set(id, { id, caseId: b.caseId, rev: b.rev, bank, mail, review, state: 'review', expires: now() + reviewLife });
      return { id, review };
    }
    const j = s.jobs.get(b.id);
    if (!j || j.caseId !== b.caseId) throw new Error('Review this action again.');
    if (b.action === 'outbox_letter' && j.review.provider === 'outbox' && j.sent) return { review: j.review };
    if (b.action === 'simulate_reply' && j.review.provider === 'outbox' && j.sent) {
      j.mail.simulate(j.sent.threadId); await j.inspect();
    } else if (b.action === 'stop' && j.controller) {
      j.controller.abort();
    } else if (b.action === 'confirm') {
      if (b.rev !== j.rev || !sameReview(j.review, b.review)) throw new Error('The reviewed action changed.');
      if (j.state !== 'review') return view(s, b.caseId, 0);
      if (now() > j.expires) throw new Error('Review expired. Prepare a new review.');
      if (j.review.kind === 'email') {
        if (j.review.provider === 'gmail' && s.mail !== j.mail) throw new Error('Gmail identity changed. Review again.');
        emit(s, j, 'sending', 'Sending the confirmed letter.');
        try {
          j.sent = await j.mail.send(j.review);
          if (!j.mail) return view(s, b.caseId, 0);
          emit(s, j, 'watching', 'Letter sent. Watching its thread for a reply.');
          watch(s, j);
        } catch { emit(s, j, 'unknown', 'Send outcome unknown. Check Sent before taking another action.'); }
      } else {
        if (activeCalls >= 4 || [...s.jobs.values()].some(other => other.controller)) throw new Error('A call is already in progress. Try again after it ends.');
        activeCalls++;
        j.controller = new AbortController();
        const signal = AbortSignal.any([j.controller.signal, AbortSignal.timeout(300000)]);
        emit(s, j, 'dialing', 'Starting the confirmed call.');
        void navigateIvr(j.review.provider === 'ivr' ? sim : phone, j.review, (state, msg) => emit(s, j, state, msg), signal)
          .catch(() => emit(s, j, 'stopped', signal.aborted ? 'Call stopped or timed out. Check the call outcome.' : 'Call could not continue. Check the provider call log.'))
          .finally(() => { delete j.controller; activeCalls--; });
      }
    } else throw new Error('Invalid communications action.');
    return view(s, b.caseId, 0);
  }
  return { dispatch, phone, close() { clearInterval(sweeper); for (const s of sessions.values()) for (const j of s.jobs.values()) clear(j); sessions.clear(); } };
}
