import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { clearSessions, readSessions, sessionRecorder } from './sessionLog';

beforeEach(() => {
  const data: Record<string, string> = {};
  vi.stubGlobal('localStorage', Object.defineProperties(data, {
    setItem: { value: (k: string, v: string) => { data[k] = v; } },
    getItem: { value: (k: string) => data[k] ?? null },
    removeItem: { value: (k: string) => { delete data[k]; } },
  }));
});
afterEach(() => vi.unstubAllGlobals());

describe('local session history', () => {
  it('captures real times, languages, turns and deduplicated outcomes', async () => {
    let time = 1000;
    const log = sessionRecorder('alice', () => time);
    log.begin('Talk');
    log.begin('Talk');
    log.turn('en-IN');
    log.turn('hi-IN');
    log.language('en-IN');
    log.result('Complaint drafted');
    log.result('Complaint drafted');
    time = 8000;
    log.begin('Chat');
    log.turn('hi-IN');
    time = 10000;
    log.end();
    expect(await readSessions('alice')).toEqual([
      { id: expect.any(String), owner: 'alice', mode: 'Chat', started: 8000, ended: 10000, turns: 1, languages: ['hi-IN'], results: [] },
      { id: expect.any(String), owner: 'alice', mode: 'Talk', started: 1000, ended: 8000, turns: 2, languages: ['en-IN', 'hi-IN'], results: ['Complaint drafted'] },
    ]);
  });
  it('keeps interrupted sessions, separate calls and guest history without guessing durations', async () => {
    const log = sessionRecorder('alice');
    log.begin('Call');
    log.end();
    log.begin('Call');
    sessionRecorder(null).begin('Guided');
    expect(await readSessions('alice')).toHaveLength(2);
    expect(await readSessions(null)).toEqual([expect.objectContaining({ mode: 'Guided', ended: null, languages: [] })]);
    expect(await readSessions('bob')).toEqual([]);
  });
  it('clears all users and does not restore an erased record when another tab ends it', async () => {
    const log = sessionRecorder('alice');
    log.begin('Call');
    sessionRecorder(null).begin('Talk');
    localStorage.setItem('other', 'keep');
    await clearSessions();
    log.end();
    expect(await readSessions('alice')).toEqual([]);
    expect(await readSessions(null)).toEqual([]);
    expect(localStorage.getItem('other')).toBe('keep');
  });
});
