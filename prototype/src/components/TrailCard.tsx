import { useEffect, useRef, useState } from 'react';
import { currentRevision, publish, type CaseRecord } from '../lib/case';
import { changeCase } from '../lib/caseStore';
import { buildPoliceLetter } from '../lib/filings';
import type { MissionSnapshot } from '../lib/mission';
import { linkLead, publicInputs, trailFindings } from '../lib/trail';
import { runTrail } from '../lib/trailRun';
import { disputed } from '../lib/missionLedger';
import { GuardedCopyButton } from './GuardedCopyButton';

export function TrailCard({ snapshot, editable, run, language = 'en', focus }: { snapshot: MissionSnapshot; editable: boolean; run?: CaseRecord['trailRun']; language?: 'en' | 'hi'; focus?: boolean }) {
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => { if (focus) heading.current?.focus(); }, [focus]);
  const step = snapshot.trail!, leads = step.leads, fields = snapshot.fields;
  const [city, setCity] = useState(leads.city ?? '');
  const [link, setLink] = useState(leads.host ?? '');
  const [linkEdited, setLinkEdited] = useState(false);
  const [bank, setBank] = useState(leads.receiptBank ?? '');
  const [upi, setUpi] = useState(String(fields.suspectUpi?.value ?? ''));
  const [phone, setPhone] = useState(String(fields.suspectPhone?.value ?? ''));
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);
  const [expired, setExpired] = useState('');
  useEffect(() => {
    if (!run) return;
    const timer = setTimeout(() => setExpired(run.id), Math.max(0, run.started + 40000 - Date.now()));
    return () => clearTimeout(timer);
  }, [run?.id, run?.started]);
  const input = publicInputs(fields, leads, snapshot);
  const police = buildPoliceLetter(snapshot, language);
  const debits = snapshot.transactions.filter(disputed);
  const canEnterBank = debits.length <= 1 && !snapshot.evidence.some(s => s.beneficiaryBank && debits.some(d => d.sourceIds.includes(s.id)));
  async function save() {
    const domain = linkEdited ? linkLead(link) : { host: leads.host, apk: leads.apk, userinfo: leads.userinfo };
    if ((link.trim() && !domain.host && !domain.apk) || (city.trim() && !/^[\p{L}\p{M} ,.-]{1,80}$/u.test(city.trim()))
      || (bank.trim() && !/^[\p{L}\p{M} &.'()-]{2,80}$/u.test(bank.trim()))
      || (upi.trim() && !/^[a-z0-9][\w.-]{1,63}@[a-z][a-z0-9]{1,31}$/i.test(upi.trim()))
      || (phone.trim() && !/^(?:\+91)?[6-9]\d{9}$/.test(phone.replace(/[\s()-]/g, '')))) {
      setMessage('Check the city, bank name, UPI ID, Indian mobile number or link. Leave unknown details blank.'); return;
    }
    setBusy(true);
    try {
      await changeCase(snapshot.caseId, c => {
        if (c.currentRev !== snapshot.rev) throw new Error('Stale');
        const next = { ...currentRevision(c).fields };
        for (const [key, value] of [['suspectUpi', upi.trim()], ['suspectPhone', phone.trim()]] as const) {
          if (!value) delete next[key];
          else if (value !== String(next[key]?.value ?? '')) next[key] = { value, confidence: 1, source: 'edited' };
        }
        return publish(c, c.id, next, new Date(), { baseRev: snapshot.rev, trailLeads: {
          ...domain, ...(city.trim() && { city: city.trim() }), ...(bank.trim() && { receiptBank: bank.trim() }),
        } }).record;
      });
      setMessage('Trail details saved on this device.');
    } catch { setMessage('The details could not be saved. Reopen the current case.'); }
    finally { setBusy(false); }
  }
  return <section className="trail-card panel space-y-3 p-4 [overflow-wrap:anywhere]" aria-label="Where your money went">
    <h2 className="text-title" id="agent-heading-trail" ref={heading} tabIndex={-1}>Where your money went</h2>
    {run?.rev === snapshot.rev && <p role="status">{expired === run.id ? 'The previous lookup was interrupted. You can retry the public checks.' : run.stage}</p>}
    <ul className="space-y-2">{trailFindings(step).map((f, i) => <li key={i}>{f.text}{' '}
      {f.source && <a className="link" href={f.source} target="_blank" rel="noreferrer">Source</a>}
      {f.archive && <> · <a className="link" href={f.archive} target="_blank" rel="noreferrer">Table copy checked</a></>}
      {f.checked && <small> · checked {f.checked}</small>}</li>)}</ul>
    {editable && <><details><summary className="link cursor-pointer">Update investigation details</summary>
      <div className="space-y-2 py-2">
        <label className="block">Payee UPI ID<input className="line-input w-full" value={upi} maxLength={97} onChange={e => setUpi(e.target.value)} /></label>
        <label className="block">Suspected caller’s mobile number<input className="line-input w-full" type="tel" value={phone} maxLength={24} onChange={e => setPhone(e.target.value)} /></label>
        <label className="block">Suspicious link or APK filename<input className="line-input w-full" value={link} maxLength={2048} onChange={e => { setLink(e.target.value); setLinkEdited(true); }} /></label>
        <label className="block">City and district<input className="line-input w-full" value={city} maxLength={80} onChange={e => setCity(e.target.value)} /></label>
        {canEnterBank && <label className="block">Beneficiary bank shown on the payment receipt<input className="line-input w-full" value={bank} maxLength={80} onChange={e => setBank(e.target.value)} /></label>}
        <button className="btn-line" onClick={() => void save()} disabled={busy}>Confirm trail details</button>
      </div></details>
      {!Object.keys(input).length && <p>Add a payee UPI ID, suspected caller’s number or suspicious link to check public records.</p>}
      {Object.keys(input).length > 0 && <details><summary className="link cursor-pointer">Check public records</summary>
        <p>The search uses DuckDuckGo or Bing. A configured Firecrawl or Jina fallback may receive the same identifiers. Supported domain registries receive the base domain.</p>
        <ul>{Object.entries(input).map(([k, v]) => <li key={k}>{k.toUpperCase()} · <code>{v}</code></li>)}</ul>
        <button className="btn-line" disabled={busy} onClick={async () => {
          setBusy(true); setMessage('Starting the investigation.');
          try { await runTrail(snapshot.caseId, snapshot.rev, input, setMessage); } finally { setBusy(false); }
        }}>Allow these public lookups</button>
      </details>}</>}
    <details><summary className="link cursor-pointer">Police complaint letter</summary>
      <pre className="whitespace-pre-wrap font-sans my-2">{police}</pre>
      <GuardedCopyButton caseId={snapshot.caseId} rev={snapshot.rev} text={police} label="Copy police letter" doneLabel="Copied" variant="link" lang="en-IN" />
    </details>
    {message && <p role="status">{message}</p>}
  </section>;
}
