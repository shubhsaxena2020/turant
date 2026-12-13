import { buildPacket } from './filings';
import { foldDigits } from './extract';
import { disputed } from './missionLedger';
import type { MissionSnapshot } from './mission';

export type PortalMode = 'sim' | 'live';
export type PortalPhase = 'opening' | 'terms' | 'phone' | 'otp' | 'captcha' | 'filling' | 'preview' | 'stuck' | 'complete';
export interface PortalView {
  rev: number; mode: PortalMode; phase: PortalPhase; seq: number; busy: boolean; message: string;
  image: string | null; captchaImage: string | null; audit: { at: string; message: string }[]; reference?: string;
}

export function portalDraft(s: MissionSnapshot) {
  const packet = buildPacket(s, { channel: 'portal' });
  if (!packet.ready) return null;
  const values = new Map(packet.rows.map(row => [row.key, row.value]));
  const get = (key: string) => values.get(key) ?? '';
  const reference = (label: string, value: string) => /^(?:UTR|transaction id|txn id|यूटीआर)$/i.test(label)
    && /^\d{12}$/.test(foldDigits(value)) ? foldDigits(value) : '';
  const rows = s.transactions.filter(disputed).map(row => ({
    bank: get(row.id + '.bank'), date: get(row.id + '.time'), amount: (row.amountMinor! / 100).toFixed(2),
    reference: reference(row.reference?.label ?? '', get(row.id + '.reference')),
  }));
  if (!s.transactions.length && !s.evidence.length && s.fields.amount && (s.fields.amount.currency ?? 'INR') === 'INR') {
    const amount = Number(s.fields.amount.value);
    if (Number.isFinite(amount) && amount > 0) rows.push({ bank: get('bank'), date: get('time'), amount: amount.toFixed(2), reference: reference('UTR', get('utr')) });
  }
  if (!rows.length || rows.length > 20) return null;
  return { story: get('description'), time: get('incidentTime'), suspectPhone: get('suspectPhone'), rows };
}

export class PortalError extends Error {
  constructor(public status: number, message: string) { super(message); }
}
export async function portalRequest(token: string, action: string, args: Record<string, unknown> = {}) {
  const r = await fetch('/api/agent', { method: 'POST', headers: { 'content-type': 'application/json' }, cache: 'no-store',
    body: JSON.stringify({ agent: 'portal', token, action, ...args }), signal: AbortSignal.timeout(12000) });
  const result = await r.json();
  if (!r.ok) throw new PortalError(r.status, result.error ?? 'Portal session unavailable.');
  return result as PortalView;
}

