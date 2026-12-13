import { useEffect, useState } from 'react';
import directory from '../data/helplines.json';
import { dial, dismissShare, findBankSms, isAndroid, peekShare, readShare, smsEvidence, type BankSms, type ShareItem } from '../lib/native';
import type { MissionLedger } from '../lib/mission';
import { EvidenceImage } from './EvidenceImage';

const button = 'min-h-11 rounded-lg border border-line px-3 py-2 font-semibold';
export function AndroidEvidence({ onAdd }: { onAdd: (incoming: MissionLedger) => boolean }) {
  const [enabled, setEnabled] = useState(isAndroid);
  const [messages, setMessages] = useState<BankSms[]>([]);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState('');
  const [bank, setBank] = useState('');
  const [shared, setShared] = useState<ShareItem | null>(null);
  const [preview, setPreview] = useState<string | File | null>(null);
  useEffect(() => {
    if (typeof window === 'undefined' || !window.addEventListener) return;
    let alive = true;
    const refresh = () => {
      setEnabled(isAndroid());
      void peekShare().then(item => { if (alive) setShared(item); }).catch(() => {});
    };
    refresh();
    window.addEventListener('turant-native-ready', refresh);
    window.addEventListener('turant-share', refresh);
    return () => { alive = false; window.removeEventListener('turant-native-ready', refresh); window.removeEventListener('turant-share', refresh); };
  }, []);
  if (!enabled) return null;
  async function search() {
    setBusy(true); setMessages([]);
    const result = await findBankSms();
    setBusy(false);
    if (result.status === 'ok') {
      setMessages(result.messages);
      setNotice(result.messages.length ? 'Choose the debit alert to add to this case.' : 'No matching debit alerts in the last three days. You can paste one below.');
    } else setNotice(result.status === 'denied' ? 'SMS access was declined. You can paste your alert below.' : 'The inbox is unavailable. You can paste your alert below.');
  }
  async function clearShare() {
    if (!shared) return;
    await dismissShare(shared.id); setPreview(null); setNotice(''); setShared(await peekShare());
  }
  async function read() {
    if (!shared) return;
    setNotice('');
    try {
      const item = await readShare(shared.id);
      if (item === null) throw new Error();
      setPreview(item);
    } catch { setNotice('Could not open this item. Share a payment alert or a PNG or JPEG under 1.5 MB.'); }
  }
  const contacts = directory.entries.filter(entry => entry.fraud.length);
  const contact = contacts.find(entry => entry.name === bank);
  async function openDialer(number: string) {
    try { if (await dial(number)) return; } catch { /* Display the local fallback. */ }
    setNotice('The dialer is unavailable. Open your phone app to enter the displayed number.');
  }
  return <div className="space-y-2">
    <button className={button} type="button" disabled={busy} onClick={() => void search()}>{busy ? 'Checking your inbox…' : 'Find the debit SMS'}</button>
    {messages.length > 0 && <div className="space-y-2">
      {messages.map((sms, i) => <button className={button + ' block w-full text-left'} key={i} onClick={() => {
        onAdd(smsEvidence(sms.body, sms)); setMessages([]); setNotice('');
      }}><strong>{sms.sender}</strong> · {new Date(sms.receivedAt).toLocaleString()}<br />{sms.body}</button>)}
      <button className="link" onClick={() => { setMessages([]); setNotice(''); }}>Close alerts</button>
    </div>}
    {shared && <div className="space-y-2">
      {preview === null && <button className={button} onClick={() => void read()}>Review shared {shared.type === 'text/plain' ? 'alert' : 'receipt'}</button>}
      {typeof preview === 'string' && <><p className="break-words">{preview}</p><button className={button} onClick={() => {
        if (onAdd(smsEvidence(preview))) void clearShare();
      }}>Add shared alert to evidence</button></>}
      {preview && typeof preview !== 'string' && <EvidenceImage initialFile={preview} onAdd={incoming => {
        const added = onAdd(incoming); if (added) void clearShare(); return added;
      }} />}
      <button className="link" onClick={() => void clearShare()}>Dismiss shared item</button>
    </div>}
    <button className={button} onClick={() => void openDialer('1930')}>Call 1930</button>
    <label className="block">My bank<select className="line-input w-full" value={bank} onChange={e => setBank(e.target.value)}>
      <option value="">Choose your bank</option>{contacts.map(entry => <option key={entry.name}>{entry.name}</option>)}</select></label>
    {contact && <button className={button} onClick={() => void openDialer(contact.fraud[0])}>Call my bank’s card-block line · {contact.fraud[0]}</button>}
    {notice && <p role="status">{notice}</p>}
  </div>;
}
