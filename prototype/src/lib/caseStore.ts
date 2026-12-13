// Cases live only on this device, in IndexedDB. Publishing a version and the "use this draft" check run under one
// per-case lock, and every write is a single read-modify-write transaction, so a stale tab cannot slip past a newer version.
import { clear, createStore, get, update, values } from 'idb-keyval';
import { checkUse, publish, withEvent, type CaseRecord, type CaseRevision } from './case';
import type { Fields, Report } from './report';
import type { MissionCommand, MissionLedger, MissionReceipt } from './mission';
import { applyCommand } from './missionCommands';
import type { TrailLeads } from './trail';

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

function lockManager(): LockManager | undefined {
  const locks = typeof navigator !== 'undefined' ? (navigator as Navigator & { locks?: LockManager }).locks : undefined;
  return locks?.request ? locks : undefined;
}

/** Run `fn` while holding the case lock (Web Locks when the browser has them; same-origin tabs share it). */
async function withLock<T>(id: string, fn: () => Promise<T>): Promise<T> {
  const locks = lockManager();
  if (locks) return locks.request(`turant-case:${id}`, fn) as Promise<T>;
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

/** The facts were edited from an older version than the saved one; nothing was saved. */
export class CaseConflict extends Error {
  constructor(public readonly record: CaseRecord) {
    super(`Version ${record.currentRev} was confirmed elsewhere.`);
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

export async function loadCases(): Promise<CaseRecord[]> {
  const s = idb();
  if (!s) throw new StorageUnavailable();
  return values<CaseRecord>(s);
}

/** Remove every case from this device (used by "Delete all" in Past complaints). */
export async function deleteAllCases(strict = false): Promise<void> {
  const s = idb();
  if (!s) return;
  try {
    await clear(s);
    announce('', 0);
  } catch (e) {
    if (strict) throw e;
  }
}

/**
 * Confirm the facts as the next version (or no-op when unchanged). `baseRev` is the version the editor started from
 * (null when it knew of no saved case). Throws CaseConflict when a newer version was saved meanwhile, and
 * StorageUnavailable if it cannot be saved.
 */
export async function publishCase(
  id: string,
  fields: Fields,
  baseRev: number | null,
  now: Date = new Date(),
  ledger?: MissionLedger,
  initialLeads?: TrailLeads,
  origin?: Pick<Report, 'ownerId' | 'sample'>,
): Promise<{ record: CaseRecord; created: boolean }> {
  const s = idb();
  if (!s) throw new StorageUnavailable();
  return withLock(id, async () => {
    let out: { record: CaseRecord; created: boolean; conflict?: boolean } | null = null;
    try {
      await update<CaseRecord>(
        id,
        (old) => {
          if (!old && baseRev !== null) throw new Error('Case is no longer saved');
          const r = publish(old ?? null, id, fields, now, { baseRev, ledger, trailLeads: old ? undefined : initialLeads });
          if (!old && origin?.ownerId) r.record.ownerId = origin.ownerId;
          if (!old && origin?.sample) r.record.sample = true;
          out = { record: r.record, created: r.created, conflict: r.conflict };
          return r.record;
        },
        s,
      );
    } catch {
      throw new StorageUnavailable();
    }
    const res = out as { record: CaseRecord; created: boolean; conflict?: boolean } | null;
    if (!res) throw new StorageUnavailable();
    if (res.conflict) throw new CaseConflict(res.record);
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

/** Commit the intent, state and receipt before invoking the device, under the same per-case lock.
 * A replay returns its receipt without repeating the handoff, even if the first tab was suspended. */
export async function runMissionCommand(op: MissionCommand, handoff?: () => void): Promise<{ record: CaseRecord; receipt: MissionReceipt }> {
  const s = idb();
  if (!s || (handoff && (!lockManager() || op.intent !== 'request_handoff'))) throw new StorageUnavailable();
  return withLock(op.caseId, async () => {
    let result: ReturnType<typeof applyCommand> | undefined;
    try {
      await update<CaseRecord>(op.caseId, old => {
        if (!old) throw new StorageUnavailable();
        result = applyCommand(old, op);
        return result.record;
      }, s);
    } catch {
      throw new StorageUnavailable();
    }
    if (!result) throw new StorageUnavailable();
    if (result.receipt.status === 'applied') {
      announce(op.caseId, result.record.currentRev);
      handoff?.();
    }
    return result;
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
  | { status: 'refused'; current: CaseRevision | null; viewed: number }
  | { status: 'copy_failed' }
  | { status: 'storage_unavailable' };

/**
 * Under the case lock, check that a view of version `rev` (undefined: the view knows of no saved case) may still be
 * used, then run `use`. Fails closed: no lock or an unreadable store means the draft is not used.
 */
async function runIfCurrent(
  id: string,
  rev: number | undefined,
  use: () => Promise<GuardedCopy>,
): Promise<GuardedCopy> {
  const s = idb();
  if (!s) return rev === undefined ? use() : { status: 'storage_unavailable' };
  // Without Web Locks another tab could publish between this check and the use, so a numbered version is not used.
  if (!lockManager() && rev !== undefined) return { status: 'storage_unavailable' };
  return withLock(id, async (): Promise<GuardedCopy> => {
    let c: CaseRecord | null;
    try {
      c = (await get<CaseRecord>(id, s)) ?? null;
    } catch {
      return { status: 'storage_unavailable' };
    }
    const check = checkUse(c, rev);
    if (!check.ok) {
      if (c && check.current) {
        const text = `Blocked use of ${check.viewed ? `version ${check.viewed}` : 'an unversioned view'}; version ${check.current.rev} is current`;
        try {
          await update<CaseRecord>(id, (old) => (old ? withEvent(old, 'refused', text) : old!), s);
        } catch {
          /* the refusal still stands */
        }
      }
      return { status: 'refused', current: check.current, viewed: check.viewed };
    }
    return use();
  });
}

/**
 * Run `go` (e.g. hand the draft to WhatsApp) only if the version this view shows is still current. `go` runs inside
 * the case lock, so no other tab can publish between the check and the hand-off.
 */
export function handOffIfCurrent(id: string, rev: number | undefined, go: () => void | Promise<void>): Promise<GuardedCopy> {
  return runIfCurrent(id, rev, async () => {
    await go();
    return { status: 'copied' };
  });
}

/**
 * Copy a draft only if the version it was built from is still the current one. The check re-reads the saved case
 * at click time (a tab that has not refreshed cannot rely on what it showed), and success is reported only after the
 * clipboard write succeeds.
 */
export function guardedCopy(id: string, rev: number | undefined, text: string): Promise<GuardedCopy> {
  return runIfCurrent(id, rev, async () => ((await writeClipboard(text)) ? { status: 'copied' } : { status: 'copy_failed' }));
}
