// Client for /api/chat: Turant's two-way conversation (an AI model on the team's server, with web search).
// The report flow never depends on it: if the brain is down, conversation mode is simply not offered.
import { turnProposals, type ActionProposal } from './actionProposals';
import { brainFetch, brainResolver } from './brainResolver';
import type { FieldKey, LangCode } from './extract';
import { speechLanguageCodes } from './speechLanguages';
import type { Fields } from './report';
import { displayValue } from './outputs';
import { missionRequest, type MissionProjection } from './missionProjection';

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
  heard?: string;
  notes: string[];
  proposals: ActionProposal[];
  action?: 'prepare';
}

export async function brainAvailable(refresh = false): Promise<boolean> {
  return (await brainResolver.resolve(refresh)) !== null;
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

export async function askBrain(messages: ChatMsg[], lang: LangCode, fields: Fields, mission?: MissionProjection): Promise<BrainTurn> {
  return brainResolver.run('chat', url => sendChat(url, messages, lang, fields, mission));
}

async function sendChat(url: string, messages: ChatMsg[], lang: LangCode, fields: Fields, mission?: MissionProjection): Promise<BrainTurn> {
  let r: Response;
  const langs = speechLanguageCodes();
  try {
    r = await brainFetch(url, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(mission ? { lang, langs, mission, messages: [{ role: 'user', content: missionRequest(messages[messages.length - 1]?.content ?? '') }] }
        : { lang, langs, report: reportSummary(fields), messages: messages.slice(-24).map(({ role, content }) => ({ role, content })) }),
      signal: AbortSignal.timeout(60_000),
    });
  } catch {
    throw 'offline' as BrainError;
  }
  if (r.status === 429) throw 'busy' as BrainError;
  if (r.status === 400 || r.status === 413) throw 'bad' as BrainError;
  if (!r.ok) {
    throw 'offline' as BrainError;
  }
  const j = (await r.json().catch(() => ({}))) as { reply?: string; heard?: unknown; sources?: { title: string; url: string }[]; notes?: unknown; action?: unknown };
  if (!j || typeof j.reply !== 'string' || !j.reply.trim()) throw 'offline' as BrainError;
  return {
    proposals: turnProposals(j),
    ...(typeof j.heard === 'string' && j.heard.trim() ? { heard: j.heard } : {}),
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
