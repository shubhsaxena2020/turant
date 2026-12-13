// In-memory operations metrics for the team console (GET /v1/admin). Counters reset when the brain restarts.
// Nothing personal is kept: events carry a kind, a status and a fixed, non-sensitive summary only.
const RING = 200;
const EVENTS = 30;

export const maskTail = (value) => {
  const s = String(value ?? '').replace(/\D/g, '');
  return s.length >= 4 ? '****' + s.slice(-4) : '****';
};

// Letters, digits and a few separators only: a bank name is fine, anything that looks like a number is not.
const safeLabel = (text, fallback = 'bank') => {
  const t = String(text ?? '').replace(/[^\p{L}\p{N} .&'-]/gu, '').replace(/\d{4,}/g, '').trim().slice(0, 40);
  return t || fallback;
};

const percentile = (sorted, p) => (sorted.length ? sorted[Math.min(sorted.length - 1, Math.ceil(p * sorted.length) - 1)] : null);

export function createMetrics({ now = Date.now, model = '' } = {}) {
  const startedAt = now();
  const counters = { chat_turns: 0, call_turns: 0, stt_requests: 0, evidence_lookups: 0 };
  const agentActions = {};
  const errors = {};
  const routes = new Map();
  const events = [];
  const state = { model };

  function record(route, status, ms) {
    if (route === '/chat' && status === 200) counters.chat_turns++;
    else if (route === '/call' && status === 200) counters.call_turns++;
    else if (route === '/stt') counters.stt_requests++;
    else if (route === '/evidence') counters.evidence_lookups++;
    if (status >= 500) errors[route] = (errors[route] ?? 0) + 1;
    let r = routes.get(route);
    if (!r) routes.set(route, (r = { count: 0, ring: [] }));
    r.count++;
    r.ring.push(Math.max(0, Math.round(ms)));
    if (r.ring.length > RING) r.ring.shift();
  }
  function agent(kind) {
    agentActions[kind] = (agentActions[kind] ?? 0) + 1;
  }
  function event(kind, status, summary) {
    events.unshift({ kind, status, at: new Date(now()).toISOString(), summary: String(summary).slice(0, 120) });
    if (events.length > EVENTS) events.pop();
  }
  // Fixed wording per communications state; the free-text message from the job is never copied.
  const emailLine = {
    sending: ['pending', 'Bank letter email sending'], watching: ['ok', 'Bank letter sent, watching for a reply'],
    reply: ['ok', 'Bank replied to the letter'], unknown: ['error', 'Bank letter send outcome unknown'],
    watch_delayed: ['error', 'Reply checks delayed'], failed: ['error', 'Bank letter email failed'],
  };
  function comms({ kind, provider, state: s, bank, elapsed }) {
    if (kind === 'email') {
      const [status, line] = emailLine[s] ?? ['info', 'Bank letter email ' + safeLabel(s, 'update')];
      return event('email', status, provider === 'outbox' && s === 'sending' ? 'Bank letter email queued (demo outbox)' : line);
    }
    const where = `${safeLabel(bank)}${provider === 'ivr' ? ' simulator' : ''}`;
    const status = ['stopped', 'failed'].includes(s) ? 'error' : ['done', 'complete', 'completed'].includes(s) ? 'ok' : 'pending';
    const hold = s === 'on_hold' && Number.isFinite(elapsed) ? ` ${Math.round(elapsed)} s` : '';
    return event('ivr_call', status, `IVR call to ${where}: ${safeLabel(String(s).replace(/_/g, ' '), 'update')}${hold}`);
  }
  function portal(phase) {
    const lines = {
      opening: 'Portal rehearsal opened', terms: 'Portal rehearsal at complaint terms', phone: 'Portal rehearsal waiting for the person\'s mobile',
      otp: 'Portal rehearsal waiting for OTP', captcha: 'Portal rehearsal waiting for captcha', filling: 'Portal rehearsal filling the complaint',
      preview: 'Portal rehearsal stopped at preview', complete: 'Portal showed an acknowledgement', stuck: 'Portal rehearsal needs a manual step',
    };
    event('portal', phase === 'stuck' ? 'error' : phase === 'complete' ? 'ok' : 'pending', lines[phase] ?? 'Portal rehearsal update');
  }

  async function snapshot(probes = {}) {
    const t = now();
    const settle = async (fn) => {
      if (!fn) return { ok: null };
      const t0 = Date.now();
      try { return { ok: !!(await Promise.race([fn(), new Promise((_, rej) => setTimeout(() => rej(new Error('timeout')), 1500))])), ms: Date.now() - t0 }; }
      catch { return { ok: false, ms: Date.now() - t0 }; }
    };
    const [stt, llm] = await Promise.all([settle(probes.stt), settle(probes.model)]);
    const latency = {};
    for (const [route, r] of routes) {
      const sorted = [...r.ring].sort((a, b) => a - b);
      latency[route] = {
        count: r.count,
        avg_ms: sorted.length ? Math.round(sorted.reduce((a, b) => a + b, 0) / sorted.length) : null,
        p95_ms: percentile(sorted, 0.95),
      };
    }
    return {
      online: true,
      started_at: new Date(startedAt).toISOString(),
      uptime_s: Math.round((t - startedAt) / 1000),
      model: { name: state.model, ok: probes.modelDown?.() ? false : llm.ok, latency_ms: llm.ms ?? null },
      stt: { ok: stt.ok, latency_ms: stt.ms ?? null },
      counters: { ...counters, agent_actions: { ...agentActions }, errors: { ...errors } },
      latency,
      events: events.slice(),
    };
  }
  return { record, agent, event, comms, portal, snapshot };
}

// One shared instance for the running brain; tests build their own with createMetrics().
export const metrics = createMetrics({ model: process.env.BRAIN_MODEL ?? 'cc/claude-sonnet-5-5' });
