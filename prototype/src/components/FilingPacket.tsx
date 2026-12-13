import { useEffect, useRef, useState } from 'react';
import { buildAmendment, buildPacket, filingBanks, PORTAL_CHECKLIST, type FilingTimes } from '../lib/filings';
import type { FilingPacketProps, Recipient } from '../lib/mission';
import { blockChecklist } from './actions/builders';
import './FilingPacket.css';
import { isAndroid, shareText } from '../lib/native';
import { bankRecipients, maskAccount, openInGmail, recallBranchHints } from '../lib/bankEmail';
import { bankEmailLetter } from '../lib/filings';
import { currentProfile } from '../lib/account';

type Props = Omit<FilingPacketProps, 'onCopy' | 'onHandoff'> & {
  times?: FilingTimes;
  onCopy: (rev: number, text: string, recipient: Recipient) => Promise<boolean>;
  onHandoff: (rev: number, go: () => void, recipient: Recipient) => Promise<boolean>;
};

type View = 'packet' | 'evidence' | 'amendment';

export function FilingPacket(props: Props) {
  const { snapshot, recipient, language, prior } = props;
  // A newly selected case or recipient must never inherit another draft's buttons or delivery status.
  const identity = JSON.stringify([snapshot.caseId, snapshot.rev, recipient, prior?.rev, language]);
  return <PacketSelection key={identity} {...props} />;
}

function PacketSelection(props: Props) {
  const { snapshot, recipient } = props;
  const [chosen, setChosen] = useState<string>();
  const banks = filingBanks(snapshot);
  if (recipient.channel !== 'bank' || recipient.bank !== undefined || banks.length < 2) return <PacketPreview {...props} />;
  return <section className="filing-packet" aria-label="Bank letters">
    <label>Choose the bank for this letter
      <select value={chosen === undefined ? '' : String(banks.indexOf(chosen))}
        onChange={event => setChosen(event.target.value === '' ? undefined : banks[Number(event.target.value)])}>
        <option value="">Choose a bank</option>
        {banks.map((bank, i) => <option key={bank} value={i}>{bank || 'Bank name missing'}</option>)}
      </select>
    </label>
    {chosen !== undefined && <PacketPreview key={chosen} {...props} recipient={{ channel: 'bank', bank: chosen }}
      prior={undefined} times={undefined} />}
  </section>;
}

function PacketPreview({ snapshot, recipient, language, prior, onCopy, onHandoff, times }: Props) {
  const packet = buildPacket(snapshot, recipient, language, times);
  const amendment = prior && buildAmendment(prior, snapshot, recipient, language);
  const [view, setView] = useState<View>(amendment ? 'amendment' : 'packet');
  const [notice, setNotice] = useState('');
  const [busy, setBusy] = useState(false);
  const inFlight = useRef(false);
  const printFrame = useRef<HTMLIFrameElement | null>(null);
  useEffect(() => () => { printFrame.current?.remove(); }, []);
  const evidence = view === 'evidence';
  const fixing = view === 'amendment' && !!amendment;
  const title = fixing ? amendment.subject : evidence ? (language === 'hi' ? 'साक्ष्य सूची' : 'Evidence index') : packet.subject;
  const text = fixing ? amendment.draft : evidence ? packet.evidenceIndex : packet.draft;
  const destination = fixing ? amendment.recipient : packet.recipient;
  const portal = destination.channel === 'portal';
  const contact = destination.channel === 'bank' ? blockChecklist(destination.bank).contact : null;
  const refused = 'This draft could not be used. Open the current saved version and try again.';

  async function run(action: () => Promise<string>) {
    if (inFlight.current) return;
    inFlight.current = true;
    setBusy(true);
    setNotice('');
    try { setNotice(await action()); }
    catch (error) {
      setNotice(error instanceof Error && error.name === 'AbortError' ? 'Sharing cancelled.' : 'The action could not finish. The text is available in this preview.');
    } finally {
      inFlight.current = false;
      setBusy(false);
    }
  }
  function copy(value: string) {
    return run(async () => await onCopy(snapshot.rev, value, destination) ? 'Copied.' : refused);
  }
  function handoff(go: () => void, message: string) {
    return run(async () => await onHandoff(snapshot.rev, go, destination) ? message : refused);
  }
  function share() {
    return run(async () => {
      let shared: Promise<void> | undefined;
      if (!await onHandoff(snapshot.rev, () => {
        shared = isAndroid() ? shareText(text).then(ok => { if (!ok) throw new Error('Share unavailable'); }) : navigator.share({ title, text });
      }, destination)) return refused;
      await shared;
      return isAndroid() ? 'Share sheet opened.' : 'Share sheet closed.';
    });
  }
  function print() {
    // Print only this reviewed artefact. Using text nodes keeps pasted markup inert.
    printFrame.current?.remove();
    const frame = document.createElement('iframe');
    frame.title = 'Print preview';
    frame.className = 'filing-print-frame';
    document.body.appendChild(frame);
    printFrame.current = frame;
    const doc = frame.contentDocument;
    if (!doc || !frame.contentWindow) throw new Error('Print unavailable');
    doc.documentElement.lang = language;
    doc.title = title;
    const style = doc.createElement('style');
    style.textContent = '@page{margin:18mm}body{font:12pt/1.5 system-ui,sans-serif;color:#151515}h1{font-size:18pt}p{white-space:pre-wrap;overflow-wrap:anywhere;orphans:3;widows:3}';
    doc.head.appendChild(style);
    text.split('\n\n').forEach((paragraph, i) => {
      const el = doc.createElement(i ? 'p' : 'h1');
      el.textContent = paragraph;
      doc.body.appendChild(el);
    });
    frame.contentWindow.focus();
    frame.contentWindow.print();
  }
  function switchView(next: View) {
    setView(next);
    setNotice('');
  }
  return <section className="filing-packet" aria-label="Filing packet">
    <nav aria-label="Document" className="filing-controls">
      <button type="button" disabled={busy} aria-pressed={view === 'packet'} onClick={() => switchView('packet')}>
        {portal ? 'Portal worksheet' : recipient.channel === 'bank' ? 'Bank letter' : '1930 notes'}
      </button>
      {packet.ready && <button type="button" disabled={busy} aria-pressed={evidence} onClick={() => switchView('evidence')}>Evidence index</button>}
      {amendment && <button type="button" disabled={busy} aria-pressed={!!fixing} onClick={() => switchView('amendment')}>Amendment</button>}
    </nav>
    <div className="filing-preview" lang={language} data-testid="filing-preview">{text}</div>
    {view === 'packet' && packet.missing.length > 0 && <details>
      <summary>Details still needed ({packet.missing.length})</summary>
      <p>Report promptly. You can provide additional details later.</p>
      <ul>{packet.missing.map(label => <li key={label} lang={language}>{label}</li>)}</ul>
    </details>}
    {portal && view === 'packet' && packet.ready && <details>
      <summary>Copy individual worksheet fields</summary>
      <p>Based on the public filing checklist. Enter your personal details on the official portal.</p>
      <small>{PORTAL_CHECKLIST}</small>
      {packet.rows.filter(row => row.value).map(row => <div className="filing-field" key={row.key}>
        <span lang={language}>{row.label}<br />{row.value}</span>
        <button type="button" disabled={busy} aria-label={'Copy ' + row.label} onClick={() => void copy(row.value)}>Copy</button>
      </div>)}
    </details>}
    {(packet.ready || fixing) && <>
      {contact && !evidence && <details><summary>Official bank contact</summary>
        <p>{contact.purpose} · {contact.numbers.join(', ')}</p>
        <small>{contact.url} · Directory checked {contact.checked}</small>
      </details>}
      {destination.channel === 'bank' && !evidence && (() => {
        const r = bankRecipients();
        return <p className="filing-hint">{r.to ? <>To: {r.to} (SBI branch pattern, please check){r.cc ? <>, Cc: {r.cc}</> : null}. Gmail opens with the letter ready; you press Send.</>
          : r.cc ? <>Cc: {r.cc}. Add your branch email in To; it is in your bank’s app or passbook. Gmail opens with the letter ready.</>
          : <>Say or type your IFSC to fill in the branch email. Otherwise add the address from your bank’s official app or website.</>}</p>;
      })()}
      <div className="filing-controls">
        <button type="button" disabled={busy} onClick={() => void copy(text)}>Copy document</button>
        <button type="button" disabled={busy} onClick={() => void handoff(print, 'Print preview requested.')}>Print / save PDF</button>
        {destination.channel === 'bank' && !evidence && <button type="button" disabled={busy}
          onClick={() => void handoff(() => {
            const h = recallBranchHints(), code = (h.ifsc || '').toUpperCase();
            const account = [h.accountTail && 'Account number: ' + maskAccount(h.accountTail), code && 'IFSC: ' + code, h.branch && 'Branch: ' + h.branch].filter(Boolean) as string[];
            const letter = language === 'en' && !fixing ? bankEmailLetter(snapshot, recipient, packet, currentProfile()?.name || '', account) : null;
            openInGmail({ ...bankRecipients(h), subject: letter?.subject ?? title, body: letter?.text ?? text });
          }, 'Gmail draft opened.')} >Open in Gmail</button>}
        {(isAndroid() || typeof navigator !== 'undefined' && typeof navigator.share === 'function') && <button type="button" disabled={busy} onClick={() => void share()}>Share document</button>}
      </div>
    </>}
    {!!notice && <p role="status">{notice}</p>}
  </section>;
}

export default FilingPacket;
