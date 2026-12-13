import { useSyncExternalStore } from 'react';
import type { LangCode } from './extract';
export interface Profile {
  id: string;
  email: string;
  name: string;
  phone: string;
  city: string;
  state: string;
  bank: string;
  speech_lang: LangCode;
  voice_on: boolean;
  created_at: string;
  updated_at: string;
  recent_signins?: { at: string; device: string }[];
}
const cache = 'turant.profile';
function read(): Profile | null {
  try {
    return JSON.parse(localStorage.getItem(cache) || 'null');
  } catch {
    return null;
  }
}
let access = '',
  profile = read(),
  checked = false;
const changes = new EventTarget();
function notify() {
  changes.dispatchEvent(new Event('change'));
}
function subscribe(fn: () => void) {
  changes.addEventListener('change', fn);
  return () => changes.removeEventListener('change', fn);
}
export function useAccount() {
  return {
    profile: useSyncExternalStore(subscribe, () => profile),
    checked: useSyncExternalStore(subscribe, () => checked),
  };
}
export function currentProfile() {
  return profile;
}
function remember(p: Profile | null) {
  profile = p;
  try {
    if (p) localStorage.setItem(cache, JSON.stringify(p));
    else localStorage.removeItem(cache);
  } catch {
    /* Session still works in memory. */
  }
  notify();
}
export class ApiError extends Error {
  constructor(
    public status: number,
    message: string,
  ) {
    super(message);
  }
}
async function request(path: string, method: string, body?: unknown) {
  const r = await fetch('/api/' + path, {
    method,
    keepalive: path === 'auth/refresh',
    credentials: 'same-origin',
    signal: AbortSignal.timeout(10000),
    cache: 'no-store',
    headers: {
      'X-Turant-Client': '1',
      'Content-Type': 'application/json',
      ...(access ? { Authorization: 'Bearer ' + access } : {}),
    },
    body: method === 'GET' ? undefined : JSON.stringify(body ?? {}),
  });
  const data = await r.json().catch(() => ({}));
  if (!r.ok) throw new ApiError(r.status, data.error || 'Please try again.');
  return data;
}
let pending: Promise<void> | undefined;
function refresh() {
  async function rotate() {
    try {
      const r = await request('auth/refresh', 'POST');
      access = r.access;
      remember(r.profile);
    } catch (e) {
      if (e instanceof ApiError && e.status === 401) {
        access = '';
        remember(null);
      }
      throw e;
    }
  }
  return (pending ??= (navigator.locks ? navigator.locks.request('turant-session', rotate) : rotate()).finally(
    () => {
      pending = undefined;
    },
  ));
}
export async function restore() {
  try {
    if (navigator.onLine && !access) await refresh();
  } catch {
    /* Reporting is always available. */
  } finally {
    checked = true;
    notify();
  }
}

if (typeof window !== 'undefined') window.addEventListener('storage', (e) => {
  if (e.key === cache) {
    const next = read();
    if (profile?.id !== next?.id) access = '';
    profile = next;
    notify();
  }
});
export async function authenticate(
  action: 'signup' | 'signin',
  body: { email: string; password: string; name?: string },
) {
  await pending?.catch(() => {});
  const r = await request('auth/' + action, 'POST', body);
  access = r.access;
  checked = true;
  remember(r.profile);
}
async function authenticated(path: string, method: string, body?: unknown) {
  if (!access) await refresh();
  try {
    return await request(path, method, body);
  } catch (e) {
    if (!(e instanceof ApiError) || e.status !== 401) throw e;
    await refresh();
    return request(path, method, body);
  }
}
export async function saveProfile(p: Profile) {
  const { name, phone, state, city, bank, speech_lang, voice_on } = p;
  remember(await authenticated('profile', 'PUT', { name, phone, state, city, bank, speech_lang, voice_on }));
}
export async function reloadProfile() {
  const owner = profile?.id;
  if (!owner) return;
  const p: Profile = await authenticated('profile', 'GET');
  if (profile?.id === owner && p.id === owner) remember(p);
}
export async function signout(all = false) {
  if (all) await authenticated('auth/signout-all', 'POST');
  else await request('auth/signout', 'POST');
  access = '';
  remember(null);
}
export async function removeAccount(confirm: string) {
  await authenticated('account', 'DELETE', { confirm });
  access = '';
  remember(null);
}
export async function exportProfile() {
  const data = await authenticated('profile/export', 'GET');
  const url = URL.createObjectURL(new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' }));
  const a = document.createElement('a');
  a.href = url;
  a.download = 'turant-profile.json';
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/** Team console data. Rejects with ApiError (401 signed out, 403 not on the team list). */
export const adminSnapshot = () => authenticated('admin', 'GET');
export const adminResetPassword = (email: string, password: string) => authenticated('admin', 'POST', { action: 'reset-password', email, password });
