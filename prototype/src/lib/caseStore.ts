// Cases live only on this device, in IndexedDB. Publishing a version and the "use this draft" check run under one
// per-case lock, and every write is a single read-modify-write transaction, so a stale tab cannot slip past a newer version.
import { clear, createStore, get, update } from 'idb-keyval';
import { checkUse, publish, withEvent, type CaseRecord, type CaseRevision } from './case';
import type { Fields } from './report';

let store: ReturnType<typeof createStore> | null | undefined;

function idb() {
  if (store !== undefined) return store;
  try {
    store = typeof indexedDB === 'undefined' ? null : createStore('turant-case', 'cases');
  } catch {
    store = null;
  }
  return store;
}

const CHANNEL = 'turant-case';

/** Run `fn` while holding the case lock (Web Locks when the browser has them; same-origin tabs share it). */
async function withLock<T>(id: string, fn: () => Promise<T>): Promise<T> {
  const locks = typeof navigator !== 'undefined' ? (navigator as Navigator & { locks?: LockManager }).locks : undefined;
  if (locks?.request) return locks.request(`turant-case:${id}`, fn) as Promise<T>;
  return fn();
}

function announce(id: string, rev: number) {
  try {
    const ch = new BroadcastChannel(CHANNEL);
    ch.postMessage({ id, rev });
    ch.close();
  } catch {
    /* no BroadcastChannel: the guard still works, views just do not refresh */
  }
}

/** Listen for new versions from other tabs (refresh only; it never decides anything). */
export function onCaseChange(fn: (id: string, rev: number) => void): () => void {
  try {
    const ch = new BroadcastChannel(CHANNEL);
    ch.onmessage = (e: MessageEvent<{ id: string; rev: number }>) => fn(e.data.id, e.data.rev);
    return () => ch.close();
  } catch {
    return () => {};
  }
}

export class StorageUnavailable extends Error {
  constructor() {
    super('This browser is not letting Turant save the case.');
  }
}

export async function loadCase(id: string): Promise<CaseRecord | null> {
  const s = idb();
  if (!s) return null;
  try {
    return (await get<CaseRecord>(id, s)) ?? null;
  } catch {
    return null;
  }
}

/** Remove every case from this device (used by "Delete all" in Past complaints). */
export async function deleteAllCases(): Promise<void> {
  const s = idb();
  if (!s) return;
  try {
    await clear(s);
  } catch {
    /* ignore */
  }
}

/** Confirm the facts as the next version (or no-op when unchanged). Throws StorageUnavailable if it cannot be saved. */
export async function publishCase(id: string, fields: Fields, now: Date = new Date()): Promise<{ record: CaseRecord; created: boolean }> {
  const s = idb();
  if (!s) throw new StorageUnavailable();
  return withLock(id, async () => {
    let out: { record: CaseRecord; created: boolean } | null = null;
    try {
      await update<CaseRecord>(
        id,
        (old) => {
          const r = publish(old ?? null, id, fields, now);
          out = { record: r.record, created: r.created };
          return r.record;
        },
        s,
      );
    } catch {
      throw new StorageUnavailable();
    }
    const res = out as { record: CaseRecord; created: boolean } | null;
    if (!res) throw new StorageUnavailable();
    if (res.created) announce(id, res.record.currentRev);
    return res;
  });
}

/** Apply a change to the stored case (steps, references). Returns the saved case. */
export async function changeCase(id: string, fn: (c: CaseRecord) => CaseRecord): Promise<CaseRecord> {
  const s = idb();
  if (!s) throw new StorageUnavailable();
  return withLock(id, async () => {
    let saved: CaseRecord | null = null;
    try {
      await update<CaseRecord>(
        id,
        (old) => {
          if (!old) throw new Error('no case');
          saved = fn(old);
          return saved;
        },
        s,
      );
    } catch {
      throw new StorageUnavailable();
    }
    const c = saved as CaseRecord | null;
    if (!c) throw new StorageUnavailable();
    announce(id, c.currentRev);
    return c;
  });
}

async function writeClipboard(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    try {
      const ta = document.createElement('textarea');
      ta.value = text;
      ta.setAttribute('readonly', '');
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      const ok = document.execCommand('copy');
      ta.remove();
      return ok;
    } catch {
      return false;
    }
  }
}

export type GuardedCopy =
  | { status: 'copied' }
  | { status: 'refused'; current: CaseRevision; viewed: number }
  | { status: 'copy_failed' }
  | { status: 'storage_unavailable' };

/**
 * Copy a draft only if the version it was built from is still the current one. The check re-reads the saved case
 * at click time (a tab that has not refreshed cannot rely on what it showed), and success is reported only after the
 * clipboard write succeeds.
 */
export async function guardedCopy(id: string, rev: number | undefined, text: string): Promise<GuardedCopy> {
  if (rev === undefined) return (await writeClipboard(text)) ? { status: 'copied' } : { status: 'copy_failed' };
  const s = idb();
  if (!s) return { status: 'storage_unavailable' };
  return withLock(id, async (): Promise<GuardedCopy> => {
    let c: CaseRecord | null;
    try {
      c = (await get<CaseRecord>(id, s)) ?? null;
    } catch {
      return { status: 'storage_unavailable' };
    }
    const check = checkUse(c, rev);
    if (!check.ok) {
      try {
        await update<CaseRecord>(id, (old) => (old ? withEvent(old, 'refused', `Blocked a copy of version ${rev}; version ${check.current.rev} is current`) : old!), s);
      } catch {
        /* the refusal still stands */
      }
      return { status: 'refused', current: check.current, viewed: check.viewed };
    }
    return (await writeClipboard(text)) ? { status: 'copied' } : { status: 'copy_failed' };
  });
}
