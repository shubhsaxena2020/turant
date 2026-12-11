// Client for /api/chat: Turant's two-way conversation (an AI model on the team's server, with web search).
// The report flow never depends on it: if the brain is down, conversation mode is simply not offered.
import type { FieldKey, LangCode } from './extract';
import type { Fields } from './report';
import { displayValue } from './outputs';

export interface ChatMsg {
  role: 'user' | 'assistant';
  content: string;
  /** Assistant turns: where a web search answer came from (shown as plain site names, never as links). */
  sources?: { title: string; url: string }[];
}

export type BrainError = 'offline' | 'busy' | 'bad';

/** One agent turn: the spoken reply, the facts it noted for the report card, and what it asked the app to do. */
export interface BrainTurn {
  reply: ChatMsg;
  notes: string[];
  action?: 'prepare';
}

let cached: { at: number; ok: boolean } | null = null;

/** Is conversation mode available right now? Cached for a minute. */
export async function brainAvailable(): Promise<boolean> {
  if (cached && Date.now() - cached.at < 60_000) return cached.ok;
  let ok = false;
  try {
    const r = await fetch('/api/chat', { signal: AbortSignal.timeout(6000) });
    ok = r.ok && (r.headers.get('content-type') ?? '').includes('json') && (await r.json()).available === true;
  } catch {
    ok = false;
  }
  cached = { at: Date.now(), ok };
  return ok;
}

const SENT_FIELDS: FieldKey[] = ['amount', 'time', 'scamType', 'bank', 'paymentApp', 'utr', 'suspectUpi', 'suspectPhone', 'suspectAccount'];

/** What the report knows so far, as short display values (the brain uses it to ask for what is missing). */
export function reportSummary(fields: Fields, now: Date = new Date()): Record<string, string> {
  const out: Record<string, string> = {};
  for (const k of SENT_FIELDS) {
    const v = displayValue(k, fields, 'en-IN', now);
    if (v) out[k] = v;
  }
  return out;
}

export async function askBrain(messages: ChatMsg[], lang: LangCode, fields: Fields): Promise<BrainTurn> {
  let r: Response;
  try {
    r = await fetch('/api/chat', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ lang, report: reportSummary(fields), messages: messages.slice(-24).map(({ role, content }) => ({ role, content })) }),
      signal: AbortSignal.timeout(60_000),
    });
  } catch {
    throw 'offline' as BrainError;
  }
  if (r.status === 429) throw 'busy' as BrainError;
  if (r.status === 400 || r.status === 413) throw 'bad' as BrainError;
  if (!r.ok) {
    cached = { at: Date.now(), ok: false };
    throw 'offline' as BrainError;
  }
  const j = (await r.json()) as { reply?: string; sources?: { title: string; url: string }[]; notes?: unknown; action?: unknown };
  if (typeof j.reply !== 'string' || !j.reply.trim()) throw 'offline' as BrainError;
  return {
    reply: { role: 'assistant', content: String(j.reply ?? ''), sources: Array.isArray(j.sources) ? j.sources.slice(0, 4) : [] },
    notes: Array.isArray(j.notes) ? j.notes.filter((n): n is string => typeof n === 'string').slice(0, 3).map((n) => n.slice(0, 300)) : [],
    ...(j.action === 'prepare' ? { action: 'prepare' as const } : {}),
  };
}

/** "rbi.org.in" from a source URL: shown as text so a poisoned search result can never become a tap-through link. */
export function siteName(url: string): string {
  try {
    return new URL(url).hostname.replace(/^www\./, '');
  } catch {
    return '';
  }
}
