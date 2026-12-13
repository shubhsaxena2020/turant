import { useEffect, useRef, useState } from 'react';
import { brainFetch, brainResolver } from '../lib/brainResolver';
import { enterPayment, parseEvidence } from '../lib/evidence';
import type { MissionLedger } from '../lib/mission';

type Box = [number, number, number, number];
interface Reading { value: string; box: Box }
interface Fields { amount: Reading | null; utr: Reading | null; time?: Reading }

function Crop({ url, field, size }: { url: string; field: Reading; size: number[] }) {
  const [x, y, right, bottom] = field.box.map((n, i) => n / 1000 * size[i % 2]);
  return <svg role="img" aria-label="Original receipt crop for comparison" className="my-1 max-h-24 w-full border"
    viewBox={[x, y, right - x, bottom - y].join(' ')}>
    <image href={url} width={size[0]} height={size[1]} />
  </svg>;
}

export function EvidenceImage({ onAdd, supplement = false, initialFile }: { onAdd: (incoming: MissionLedger) => boolean; supplement?: boolean; initialFile?: File }) {
  const [file, setFile] = useState<File | null>(initialFile ?? null);
  const [url, setUrl] = useState('');
  const [size, setSize] = useState([0, 0]);
  const [fields, setFields] = useState<Fields | null>(null);
  const [direction, setDirection] = useState<'' | 'debit' | 'credit'>('');
  const [useRefValue, setUseRefValue] = useState(false);
  const [useTime, setUseTime] = useState(false);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState('');
  const [sourceId, setSourceId] = useState('');
  const run = useRef<AbortController | null>(null);
  useEffect(() => {
    if (!file) return;
    const objectUrl = URL.createObjectURL(file);
    setUrl(objectUrl);
    return () => { URL.revokeObjectURL(objectUrl); run.current?.abort(); };
  }, [file]);

  async function read() {
    if (!file || busy || !size[0]) return;
    const controller = new AbortController();
    run.current = controller;
    const timer = setTimeout(() => controller.abort(), 35000);
    setBusy(true); setFields(null); setNotice('Reading the selected receipt…');
    try {
      const backend = await brainResolver.resolve();
      if (!backend || controller.signal.aborted) throw new Error();
      const endpoint = backend === 'site' ? '/api/evidence' :
        (import.meta.env.VITE_LOCAL_BRAIN_URL || 'http://127.0.0.1:8791').replace(/\/$/, '') + '/v1/evidence';
      const digest = await crypto.subtle.digest('SHA-256', await file.arrayBuffer());
      const response = await brainFetch(endpoint, { method: 'POST', headers: { 'content-type': file.type }, body: file,
        signal: controller.signal, credentials: 'omit', redirect: 'error', cache: 'no-store' });
      if (!response.ok) throw new Error();
      const result: Fields = await response.json();
      if (controller.signal.aborted) return;
      setSourceId('image-' + Array.from(new Uint8Array(digest), b => b.toString(16).padStart(2, '0')).join(''));
      setFields(result);
      setNotice(result.amount || (supplement && (result.utr || result.time)) ? 'Compare each proposed value with its original crop.' : 'The payment amount was unreadable. Paste the alert or enter it manually.');
    } catch { if (run.current === controller) setNotice('Image reading is unavailable. Paste the alert or enter a payment manually.'); }
    finally { clearTimeout(timer); if (run.current === controller) setBusy(false); }
  }

  function accept() {
    if (!fields || !direction || !sourceId || (!fields.amount && !supplement)) return;
    const reference = useRefValue ? fields.utr?.value ?? '' : '';
    const result = fields.amount ? enterPayment({ amount: fields.amount.value, direction, bank: '', referenceLabel: 'UTR', reference }, sourceId)
      : parseEvidence({ text: (direction === 'debit' ? 'Debited' : 'Credited') + (reference ? ' UTR ' + reference : ''), id: sourceId });
    const source = result.evidence[0];
    if (!source) { setNotice(result.issues.join(' ')); return; }
    source.kind = 'image'; source.label = 'Receipt checked by you'; source.location = 'Selected receipt';
    if (fields.time && useTime) {
      const row = result.transactions[0];
      row.time = { text: fields.time.value, precision: /:\d{2}:\d{2}/.test(fields.time.value) ? 'second' : 'minute' };
      row.origins.push({ field: 'time', sourceId: source.id, location: '', status: 'user-confirmed' });
    }
    for (const origin of result.transactions[0].origins) {
      const field = origin.field === 'time' ? fields.time : origin.field === 'reference' ? fields.utr : ['amountMinor', 'currency'].includes(origin.field) ? fields.amount : null;
      origin.location = field ? 'Crop [left, top, right, bottom] in thousandths: ' + field.box.join(', ') : 'Your payment selection';
    }
    if (onAdd(result)) { setFile(null); setUrl(''); setFields(null); setSize([0, 0]); setNotice('Receipt fields added for review.'); }
  }

  return <div className="space-y-2">
    <label className="block">Choose one receipt (PNG or JPEG, up to 1.5 MB)
      <input type="file" accept="image/png,image/jpeg" className="block max-w-full py-2" disabled={busy} onChange={e => {
        const selected = e.target.files?.[0]; e.target.value = '';
        if (!selected) return;
        setFile(null); setUrl(''); setFields(null); setSourceId(''); setSize([0, 0]); setDirection(''); setUseRefValue(false); setUseTime(false);
        if (!['image/png', 'image/jpeg'].includes(selected.type) || selected.size > 1_500_000) { setNotice('Choose one PNG or JPEG under 1.5 MB.'); return; }
        setFile(selected); setNotice('');
      }} />
    </label>
    {file && url && <>
      <img className="max-h-52 max-w-full" src={url} alt="Selected receipt before sending" onLoad={e => setSize([e.currentTarget.naturalWidth, e.currentTarget.naturalHeight])}
        onError={() => { setSize([0, 0]); setNotice('This image could not be opened. Paste the receipt text instead.'); }} />
      <p className="text-base">The next button sends this whole image to Turant’s AI provider. Crop out OTPs, PINs and unrelated details on your device first.</p>
      <button className="btn-line" type="button" disabled={busy || !size[0]} onClick={() => void read()}>Send this receipt for AI reading</button>
    </>}
    {notice && <p role="status">{notice}</p>}
    {fields && (fields.amount || (supplement && (fields.utr || fields.time))) && url && <>
      {fields.amount && <><p>Proposed amount · INR {fields.amount.value}</p><Crop field={fields.amount} url={url} size={size} /></>}
      {fields.utr && <><p>Proposed UTR · {fields.utr.value}</p><Crop field={fields.utr} url={url} size={size} />
        <label className="block"><input type="checkbox" checked={useRefValue} onChange={e => setUseRefValue(e.target.checked)} /> I checked the UTR digits. Include this reference.</label></>}
      {fields.time && <><p>Proposed transaction time · {fields.time.value}</p><Crop field={fields.time} url={url} size={size} />
        <label className="block"><input type="checkbox" checked={useTime} onChange={e => setUseTime(e.target.checked)} /> I checked the transaction time. Include it.</label></>}
      <label className="block">What does your original receipt show?<select className="line-input w-full" value={direction} onChange={e => setDirection(e.target.value as typeof direction)}>
        <option value="">Choose a completed payment</option><option value="debit">Money left my account</option><option value="credit">Money entered my account</option>
      </select></label>
      <button type="button" className="btn-line" disabled={!direction || (supplement && !useRefValue && !useTime)} onClick={accept}>{supplement ? 'Review these details for my debit' : 'I checked the amount. Add this payment.'}</button>
    </>}
  </div>;
}
