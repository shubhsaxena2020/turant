import type { LangCode } from './extract';

export type SessionMode = 'Talk' | 'Call' | 'Chat' | 'Guided';
export type SessionResult = 'Report details saved' | 'Complaint drafted' | 'Call summary created'
  | 'Block script opened' | 'Reporting step saved' | 'Evidence saved' | 'Reporting packet prepared';
export interface SessionEntry {
  id: string;
  owner: string | null;
  mode: SessionMode;
  started: number;
  ended: number | null;
  languages: LangCode[];
  turns: number;
  results: SessionResult[];
}

const prefix = 'turant.session.';
const temporary = new Map<string, SessionEntry>();

function write(entry: SessionEntry, first = false) {
  try {
    // Another tab can erase the history while this session is open.
    if (!first && !temporary.has(entry.id) && localStorage.getItem(prefix + entry.id) === null) return;
    localStorage.setItem(prefix + entry.id, JSON.stringify(entry));
    temporary.delete(entry.id);
  } catch {
    temporary.set(entry.id, structuredClone(entry));
  }
}

export function readSessions(owner: string | null) {
  const rows = new Map<string, SessionEntry>();
  try {
    for (const key of Object.keys(localStorage)) {
      if (!key.startsWith(prefix)) continue;
      const row: SessionEntry = JSON.parse(localStorage.getItem(key)!);
      rows.set(row.id, row);
    }
  } catch { /* Limited storage: the current tab can still show its sessions. */ }
  for (const [id, row] of temporary) rows.set(id, row);
  return [...rows.values()].filter(s => s.owner === owner).sort((a, b) => b.started - a.started);
}

export function clearSessions() {
  temporary.clear();
  for (const key of Object.keys(localStorage)) if (key.startsWith(prefix)) localStorage.removeItem(key);
}

/** Write on each interaction. An interrupted session keeps an unknown end time. */
export function sessionRecorder(owner: string | null, now = Date.now) {
  let active: SessionEntry | undefined;
  function end() {
    if (!active) return;
    active.ended = Math.max(active.started, now());
    write(active);
    active = undefined;
  }
  function begin(mode: SessionMode) {
    if (active?.mode === mode) return;
    end();
    active = { id: crypto.randomUUID(), owner, mode, started: now(), ended: null, turns: 0, languages: [], results: [] };
    write(active, true);
  }
  function language(lang: LangCode) {
    if (active && !active.languages.includes(lang)) {
      active.languages.push(lang);
      write(active);
    }
  }
  function turn(lang: LangCode) {
    if (!active) return;
    if (!active.languages.includes(lang)) active.languages.push(lang);
    active.turns++;
    write(active);
  }
  function result(label: SessionResult) {
    if (!active || active.results.includes(label)) return;
    active.results.push(label);
    write(active);
  }
  return { begin, turn, language, result, end };
}
export type SessionRecorder = ReturnType<typeof sessionRecorder>;
