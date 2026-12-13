import { parseEvidence } from './evidence';

export interface BankSms { sender: string; body: string; receivedAt: number }
export type SmsResult = { status: 'ok'; messages: BankSms[] } | { status: 'denied' | 'unavailable' };
export interface ShareItem { id: string; type: 'text/plain' | 'image/jpeg' | 'image/png' }
interface NativeApi {
  version: number;
  appInfo(): Promise<{ version: number; appVersion: string; capabilities: string[] }>;
  findBankSms(daysBack: number): Promise<SmsResult>;
  dial(number: string): Promise<boolean>;
  shareText(text: string): Promise<boolean>;
  peekShare(): Promise<ShareItem | null>;
  readShare(id: string): Promise<{ text: string } | { mime: string; base64: string } | null>;
  dismissShare(id: string): Promise<boolean>;
}
declare global { interface Window { TurantAndroid?: NativeApi } }

function bridge() {
  const api = typeof window !== 'undefined' && window.TurantAndroid;
  return api && api.version === 1 ? api : undefined;
}
export const isAndroid = () => !!bridge();
export const appInfo = () => bridge()?.appInfo() ?? Promise.resolve(null);
export const dial = (number: string) => bridge()?.dial(number) ?? Promise.resolve(false);
export const shareText = (text: string) => bridge()?.shareText(text) ?? Promise.resolve(false);
export const peekShare = () => bridge()?.peekShare() ?? Promise.resolve(null);
export const dismissShare = (id: string) => bridge()?.dismissShare(id) ?? Promise.resolve(false);
export async function findBankSms(daysBack = 3): Promise<SmsResult> {
  try { return await bridge()?.findBankSms(daysBack) ?? { status: 'unavailable' }; }
  catch { return { status: 'unavailable' }; }
}
export async function readShare(id: string): Promise<string | File | null> {
  const item = await bridge()?.readShare(id);
  if (!item) return null;
  if ('text' in item) return item.text;
  const bytes = Uint8Array.from(atob(item.base64), char => char.charCodeAt(0));
  return new File([bytes], 'Shared receipt', { type: item.mime });
}

// The sender header can supply bank provenance when the alert only says "your A/c".
const headers: Record<string, string> = {
  HDFCBK: 'HDFC Bank', HDFCBN: 'HDFC Bank', SBIUPI: 'SBI', SBIPSG: 'SBI', SBIINB: 'SBI', SBICRD: 'SBI',
  ICICIB: 'ICICI Bank', ICICIT: 'ICICI Bank', AXISBK: 'Axis Bank', AXISUP: 'Axis Bank',
  KOTAKB: 'Kotak Mahindra Bank', KOTAKM: 'Kotak Mahindra Bank', PNBSMS: 'Punjab National Bank (PNB)', PNBUPI: 'Punjab National Bank (PNB)',
};
export function smsEvidence(body: string, metadata?: Pick<BankSms, 'sender' | 'receivedAt'>) {
  const parsed = parseEvidence({ text: body, kind: 'text', label: metadata ? 'Bank SMS' : 'Shared payment alert',
    capturedAt: metadata ? new Date(metadata.receivedAt).toISOString() : undefined });
  if (metadata) {
    for (const source of parsed.evidence) source.kind = 'sms';
    const header = metadata.sender.toUpperCase().replace(/^[A-Z]{2}-/, '').replace(/-[A-Z]$/, '');
    for (const row of parsed.transactions) {
      if (row.bank || !headers[header]) continue;
      row.bank = headers[header];
      row.origins.push({ field: 'bank', sourceId: row.sourceIds[0], location: 'SMS sender ' + header, status: 'observed' });
    }
  }
  return parsed;
}
