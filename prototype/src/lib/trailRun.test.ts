import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { currentRevision, publish, type CaseRecord } from './case';
import { changeCase } from './caseStore';
import { runTrail } from './trailRun';

vi.mock('./caseStore', () => ({ changeCase: vi.fn() }));
const input = { domain: 'example.com' };
const step = { checked: '2026-12-13', rdap: { status: 'unknown' }, mentions: [{ kind: 'domain', status: 'checked', sources: [] }] };
const stream = (result: unknown) => new Response(JSON.stringify({ step: 'done', result }) + '\n');
let record: CaseRecord;
beforeEach(() => {
  record = publish(null, 'case', {}, new Date(), { baseRev: null, trailLeads: { host: input.domain } }).record;
  vi.mocked(changeCase).mockImplementation(async (_id, edit) => (record = edit(record)));
});
afterEach(() => { vi.unstubAllGlobals(); vi.clearAllMocks(); });

it('refuses stale or changed consent, duplicate in-flight lookups and late results after a correction', async () => {
  let release!: (response: Response) => void;
  const fetch = vi.fn(() => new Promise<Response>(resolve => { release = resolve; }));
  vi.stubGlobal('fetch', fetch);
  await runTrail('case', 1, { domain: 'another.com' }, vi.fn());
  expect(fetch).not.toHaveBeenCalled();
  const inFlight = runTrail('case', 1, input, vi.fn());
  await vi.waitFor(() => expect(fetch).toHaveBeenCalledTimes(1));
  await runTrail('case', 1, input, vi.fn());
  expect(fetch).toHaveBeenCalledTimes(1);
  record = publish(record, 'case', {}, new Date(), { baseRev: 1, trailLeads: { host: 'different.com' } }).record;
  release(stream(step));
  await inFlight;
  expect(record.currentRev).toBe(2);
  expect(currentRevision(record).trail?.checks).toBeUndefined();
});

it('drops incomplete streams and foreign citations, then permits a successful retry', async () => {
  const fetch = vi.fn().mockResolvedValueOnce(new Response('{"step":"mentions"}\n'))
    .mockResolvedValueOnce(stream({ ...step, rdap: { status: 'unknown', source: 'https://unsafe.example/call' } }))
    .mockResolvedValueOnce(stream(step));
  vi.stubGlobal('fetch', fetch);
  await runTrail('case', 1, input, vi.fn());
  await runTrail('case', 1, input, vi.fn());
  expect(record.trailRun).toBeUndefined();
  expect(record.trailFailedRev).toBe(1);
  expect(record.currentRev).toBe(1);
  expect(JSON.stringify(record)).not.toContain('unsafe.example');
  await runTrail('case', 1, input, vi.fn());
  expect(record.currentRev).toBe(2);
  expect(record.trailFailedRev).toBeUndefined();
  expect(currentRevision(record).trail?.checks).toEqual(step);
});
