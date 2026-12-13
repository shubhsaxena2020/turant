import { useEffect, useRef, useState } from 'react';
import { changeCase, handOffIfCurrent } from '../lib/caseStore';
import { commandFor } from '../lib/missionCommands';
import type { MissionSnapshot, MissionStep } from '../lib/mission';
import { portalDraft, PortalError, portalRequest, type PortalMode, type PortalView } from '../lib/portalAutopilot';
import { useMission } from './MissionController';

type Session = { token: string; rev: number; activityId?: string };
const button = 'btn-line !w-auto !px-4 !py-2 text-sm';
const commands = { terms: 'accept', phone: 'requestOtp', otp: 'otp', captcha: 'captcha', stuck: 'resume' };
const labels = { terms: 'I have read and accept these terms', phone: 'Request OTP for my number', otp: 'Enter my code in the portal',
  captcha: 'Enter my answer and fill the complaint', stuck: 'I checked the laptop · continue' };

export function PortalAutopilot({ snapshot, step, say, startLabel }: { snapshot: MissionSnapshot; step: MissionStep; say: (text: string) => void; startLabel?: string }) {
  const m = useMission()!;
  const { caseId, rev } = snapshot;
  const storageKey = 'turant-portal:' + caseId;
  const draft = portalDraft(snapshot);
  const [mode, setMode] = useState<PortalMode>('sim');
  const [session, setSession] = useState<Session | null>(() => {
    try { return JSON.parse(sessionStorage.getItem(storageKey) ?? 'null'); } catch { return null; }
  });
  const [view, setView] = useState<PortalView | null>(null);
  const [value, setValue] = useState('');
  const [error, setError] = useState('');
  const [sending, setSending] = useState(false);
  const locked = useRef(false);
  const auditStamp = useRef('');
  const current = useRef(session);
  const mounted = useRef(false);
  useEffect(() => { setValue(''); }, [view?.phase]);
  useEffect(() => { mounted.current = true; return () => { mounted.current = false; }; }, []);
  function remember(next: Session | null) {
    current.current = next;
    try {
      if (next) sessionStorage.setItem(storageKey, JSON.stringify(next));
      else sessionStorage.removeItem(storageKey);
    } catch { /* The open page can still follow its session. */ }
    if (mounted.current) setSession(next);
  }
  function forget() { remember(null); setView(null); setValue(''); auditStamp.current = ''; }
  async function closeActivity(s: Session) {
    await changeCase(caseId, c => c.portalActivity?.rev === s.rev && c.portalActivity.activityId === s.activityId
      ? { ...c, portalActivity: { ...c.portalActivity, ended: true } } : c);
  }
  async function show(s: Session, next: PortalView) {
    if (!mounted.current || current.current?.token !== s.token || s.rev !== rev) return;
    setView(old => old && old.seq > next.seq ? old : next);
    const stamp = next.audit.length + ':' + next.audit[next.audit.length - 1]?.at;
    if (stamp === auditStamp.current) return;
    // Store only the brain's fixed step labels. Screenshots, login inputs and session capability stay out of the case.
    const prefix = (next.mode === 'sim' ? 'Portal rehearsal' : 'Portal autopilot') + ' v' + rev + ' · ';
    await changeCase(caseId, c => {
      const entries = next.audit.map(a => ({ at: a.at, kind: 'step' as const, text: prefix + a.message }))
        .filter(e => !c.events.some(old => old.at === e.at && old.text === e.text));
      return { ...c, events: [...c.events, ...entries], ...(c.currentRev === rev && {
        portalActivity: { rev, mode: next.mode, phase: next.phase, at: new Date().toISOString(), activityId: s.activityId }
      }) };
    });
    auditStamp.current = stamp;
  }
  useEffect(() => {
    if (!session) return;
    let cancelled = false, timer: ReturnType<typeof setTimeout>;
    async function poll(s: Session) {
      if (locked.current) { timer = setTimeout(() => void poll(s), 1000); return; }
      try {
        if (s.rev !== rev) {
          await portalRequest(s.token, 'stop').catch(() => {});
          if (!cancelled) { forget(); setError('The case changed. Review the new version before starting again.'); }
          return;
        }
        const next = await portalRequest(s.token, 'status');
        if (!cancelled && !locked.current) { await show(s, next); setError(''); }
      } catch (e) {
        if (cancelled) return;
        if (e instanceof PortalError && [404,410].includes(e.status)) {
          forget(); setError(e.message); await closeActivity(s).catch(() => {}); return;
        }
        setError('Connection interrupted. Reconnecting to the same laptop session.');
      }
      if (!cancelled) timer = setTimeout(() => void poll(s), 3000);
    }
    void poll(session);
    return () => { cancelled = true; clearTimeout(timer); };
  }, [session, rev, caseId]);

  async function guarded<T>(work: () => Promise<T>) {
    let request: Promise<T> | undefined;
    const result = await handOffIfCurrent(caseId, rev, () => { request = work(); });
    if (result.status !== 'copied' || !request) throw new Error('Review the current saved case before continuing.');
    return request;
  }
  async function act(action: string) {
    if (locked.current) return;
    locked.current = true; setSending(true); setError('');
    try {
      if (action === 'start' && draft) {
        const token = Array.from(crypto.getRandomValues(new Uint8Array(32)), n => n.toString(16).padStart(2,'0')).join('');
        const s = { token, rev, activityId: crypto.randomUUID() };
        const next = await guarded(() => {
          remember(s);
          return portalRequest(token, 'start', { rev, draft, mode, confirmed: true });
        });
        await show(s, next);
      } else if (session && action === 'stop') {
        await portalRequest(session.token, 'stop');
        forget();
        await closeActivity(session);
      } else if (session && view) {
        if (session.rev !== rev || view.rev !== rev) throw new Error('This session belongs to an earlier case version.');
        const input = value.trim(); setValue('');
        const next = await guarded(() => portalRequest(session.token, action, { seq: view.seq, confirmed: true,
          ...(['requestOtp','otp','captcha'].includes(action) && { value: input }) }));
        await show(session, next);
      }
    } catch (e) {
      if (action === 'start' && e instanceof PortalError && e.status < 500) forget();
      setError(e instanceof Error ? e.message : 'Could not reach the laptop.');
    } finally { locked.current = false; if (mounted.current) setSending(false); }
  }
  function saveReference() {
    if (!view?.reference || view.rev !== rev || view.mode !== 'live' || view.phase !== 'complete' || !m.record) return;
    const command = commandFor(m.record, 'record_outcome', step);
    command.baseRev = rev;
    command.args = { outcome: 'reported', reference: view.reference, referenceSource: 'portal-confirmation' };
    m.propose(command, 'Save the acknowledgement ' + view.reference + ' for this portal complaint (version ' + rev + ')?');
  }

  const phase = view?.phase;
  const action = phase && phase in commands ? phase as keyof typeof commands : null;
  const entry = phase === 'phone' || phase === 'otp' || phase === 'captcha';
  return <section className="space-y-3 border-t pt-3" aria-label="Portal autopilot">
    <h3 className="font-semibold" tabIndex={-1} id="agent-heading-portal">Portal autopilot</h3>
    {!session && <>
      <label className="block">Destination <select className="line-input" value={mode} onChange={e => setMode(e.target.value as PortalMode)}>
        <option value="sim">Local practice portal</option><option value="live">National Cyber Crime Reporting Portal</option>
      </select></label>
      {draft ? <>
        <details open><summary>Review the details to share · version {rev}</summary>
          <p>{draft.story}</p><p>{draft.time}</p>
          <ol>{draft.rows.map((r,i) => <li key={i}>Payment {i+1} · ₹{r.amount} · {r.bank || 'bank missing'} · {r.date || 'date missing'} · {r.reference || 'reference missing'}</li>)}</ol>
          {draft.suspectPhone && <p>Suspect number · {draft.suspectPhone}</p>}
        </details>
        <p>{mode === 'sim' ? `Start rehearsal to send the reviewed details from version ${rev} of this case to the laptop simulator. Rehearsal ends at preview.`
          : 'Send the details above to your laptop to fill the complaint on cybercrime.gov.in. The portal may save intermediate steps. Review and submit in the same laptop browser yourself.'}</p>
        <button className={startLabel ? 'btn-main' : button} disabled={sending} onClick={() => void act('start')}>{mode === 'sim' ? startLabel ?? 'Start portal rehearsal' : 'Share these details and start autopilot'}</button>
      </> : <p>Confirm the disputed INR payments before starting the portal session.</p>}
    </>}
    {session && <>
      <p role="status">{view?.message ?? 'Connecting to the laptop…'}</p>
      {view && <small>{view.mode === 'sim' ? 'Local rehearsal' : 'cybercrime.gov.in'} · version {view.rev}</small>}
      {view?.image && <img className="w-full rounded border" alt="Current portal page on the laptop" src={view.image} />}
      {phase === 'captcha' && view?.captchaImage && <img alt="Captcha for you to read" src={view.captchaImage} />}
      {entry && <label className="block">{phase === 'phone' ? 'Your mobile number' : phase === 'otp' ? 'Your code' : 'Your captcha answer'}
        <input key={phase} className="line-input w-full" type={phase === 'phone' ? 'tel' : 'password'}
          inputMode={phase === 'captcha' ? 'text' : 'numeric'} autoComplete="off" spellCheck={false} value={value}
          maxLength={phase === 'phone' ? 10 : phase === 'otp' ? 8 : 24} onChange={e => setValue(e.target.value)} />
      </label>}
      {action && <button className={button} disabled={sending || view?.busy || (entry && !value.trim())} onClick={() => void act(commands[action])}>{labels[action]}</button>}
      {view?.phase === 'complete' && <button className={button} onClick={saveReference}>Review acknowledgement {view.reference}</button>}
      {view && <><button className="link" onClick={() => say(view.message)}>Read current step aloud</button>
        <details><summary>Portal activity</summary><ol>{view.audit.map((a,i) => <li key={i}><time>{new Date(a.at).toLocaleTimeString()}</time> · {a.message}</li>)}</ol></details></>}
      <button className="link" disabled={sending} onClick={() => void act('stop')}>End session and close laptop browser</button>
    </>}
    {error && <p role="alert">{error}</p>}
  </section>;
}
