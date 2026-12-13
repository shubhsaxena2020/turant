import type { LangCode } from './extract';
import { clear, createStore, promisifyRequest, values } from 'idb-keyval';

export type SessionMode = 'Talk' | 'Call' | 'Chat' | 'Guided';
export type SessionResult = 'Report details saved' | 'Complaint drafted' | 'Call summary created'
  | 'Block script opened' | 'Reporting step saved' | 'Evidence saved' | 'Reporting packet prepared'
  | 'Assistant replied' | 'Call note created';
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
let store: ReturnType<typeof createStore> | undefined;
let pending = Promise.resolve();
const fallback = new Set<string>();
function database() {
  if (typeof indexedDB !== 'undefined') return store ??= createStore('turant-sessions', 'sessions');
}

function writeFallback(entry: SessionEntry, first: boolean) {
  try {
    // Another tab can erase the history while this session is open.
    if (!first && !temporary.has(entry.id) && localStorage.getItem(prefix + entry.id) === null) return;
    localStorage.setItem(prefix + entry.id, JSON.stringify(entry));
    temporary.delete(entry.id);
  } catch {
    temporary.set(entry.id, structuredClone(entry));
  }
}

function write(entry: SessionEntry, first = false) {
  const row = structuredClone(entry);
  pending = pending.then(async () => {
    try {
      const db = database();
      if (!db || fallback.has(row.id)) return writeFallback(row, first);
      await db('readwrite', s => {
        if (first) s.put(row, row.id);
        else {
          const existing = s.getKey(row.id);
          existing.onsuccess = () => { if (existing.result !== undefined) s.put(row, row.id); };
        }
        return promisifyRequest(s.transaction);
      });
    } catch {
      fallback.add(row.id);
      writeFallback(row, true);
    }
  });
}

export async function readSessions(owner: string | null) {
  await pending;
  const rows = new Map<string, SessionEntry>();
  try {
    const db = database();
    if (db) for (const row of await values<SessionEntry>(db)) rows.set(row.id, row);
  } catch { /* Read the local fallback if IndexedDB is blocked. */ }
  try {
    for (const key of Object.keys(localStorage)) {
      if (!key.startsWith(prefix)) continue;
      try {
        const row: SessionEntry = JSON.parse(localStorage.getItem(key)!);
        if (row && row.id === key.slice(prefix.length)) rows.set(row.id, row);
      } catch { /* Ignore a damaged entry and continue with the rest of the log. */ }
    }
  } catch { /* Limited storage: the current tab can still show its sessions. */ }
  for (const [id, row] of temporary) rows.set(id, row);
  return [...rows.values()].filter(s => s.owner === owner).sort((a, b) => b.started - a.started);
}

export async function clearSessions() {
  await pending;
  temporary.clear();
  try {
    for (const key of Object.keys(localStorage)) if (key.startsWith(prefix)) localStorage.removeItem(key);
  } finally {
    const db = database();
    if (db) await clear(db);
  }
}

/** Write on each interaction. An interrupted session keeps an unknown end time. */
export function sessionRecorder(owner: string | null, now = Date.now) {
  let active: SessionEntry | undefined;
  function end() {
    if (!active) return;
    const mode = active.mode;
    active.ended = Math.max(active.started, now());
    write(active);
    active = undefined;
    return mode;
  }
  function begin(mode: SessionMode) {
    if (active?.mode === mode) return;
    end();
    const id = globalThis.crypto?.randomUUID?.() ?? Date.now().toString(36) + Math.random().toString(36).slice(2);
    active = { id, owner, mode, started: now(), ended: null, turns: 0, languages: [], results: [] };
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
  return { begin, turn, language, result, end, review: () => { if (!active) begin('Guided'); } };
}
export type SessionRecorder = ReturnType<typeof sessionRecorder>;
