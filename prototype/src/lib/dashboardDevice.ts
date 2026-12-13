import { deleteAllCases, loadCases } from './caseStore';
import { dashboardCases } from './dashboard';
import { clearSessions, readSessions } from './sessionLog';
import { deleteAllReports, loadReports } from './storage';

const inclusionKey = (owner: string, id: string) => 'turant.dashboard.include.' + owner + '.' + id;

export function includeCase(owner: string, id: string, include: boolean) {
  const key = inclusionKey(owner, id);
  if (include) localStorage.setItem(key, '1');
  else localStorage.removeItem(key);
}

export async function readDashboard(owner: string | null) {
  const [reports, records, sessions] = await Promise.all([loadReports(), loadCases().catch(() => null), readSessions(owner)]);
  const cases = dashboardCases(reports, records ?? []);
  const included = new Set<string>();
  if (owner) {
    for (const c of cases) {
      try {
        if (!c.owner && localStorage.getItem(inclusionKey(owner, c.id))) included.add(c.id);
      } catch { /* Unassigned cases require explicit inclusion. */ }
    }
  }
  return { cases, included, sessions, complete: records !== null };
}

export async function clearDashboardDevice() {
  // Try each store even if one is unavailable. A retry can finish a partial clear.
  const results = await Promise.allSettled([deleteAllReports(true), deleteAllCases(true), clearSessions()]);
  for (const key of Object.keys(localStorage)) {
    if (key.startsWith('turant.') && key !== 'turant.profile') localStorage.removeItem(key);
  }
  for (const key of Object.keys(sessionStorage)) {
    if (key.startsWith('turant-portal:')) sessionStorage.removeItem(key);
  }
  if (results.some(r => r.status === 'rejected')) throw new Error('Some device records could not be cleared. Please retry.');
}
