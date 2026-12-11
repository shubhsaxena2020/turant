import { describe, expect, it } from 'vitest';
import { checkUse, changedFields, currentRevision, markStep, nextAction, publish, recordCall, stepStatusText } from './case';
import type { Fields } from './report';

const T0 = new Date('2026-12-13T07:00:00Z');
const T1 = new Date('2026-12-13T07:05:00Z');

const v1: Fields = {
  amount: { value: 200000, confidence: 0.9, source: 'voice' },
  bank: { value: 'HDFC Bank', confidence: 0.9, source: 'voice' },
  scamType: { value: 'fake_customer_care', confidence: 0.8, source: 'voice' },
};
const v2: Fields = { ...v1, amount: { value: 250000, confidence: 0.95, source: 'edited' } };

describe('publish', () => {
  it('creates version 1 with three open steps', () => {
    const { record, created } = publish(null, 'r1', v1, T0);
    expect(created).toBe(true);
    expect(record.currentRev).toBe(1);
    expect(record.steps.map((s) => s.status)).toEqual(['todo', 'todo', 'todo']);
    expect(nextAction(record)).toBe('Call 1930 now');
  });

  it('confirming the same facts again makes no new version', () => {
    const a = publish(null, 'r1', v1, T0).record;
    const again = publish(a, 'r1', { ...v1, amount: { value: 200000, confidence: 0.5, source: 'tap' } }, T1);
    expect(again.created).toBe(false);
    expect(again.record).toBe(a);
  });

  it('a corrected amount makes version 2 and keeps version 1 unchanged', () => {
    const a = publish(null, 'r1', v1, T0).record;
    const { record, created, changed } = publish(a, 'r1', v2, T1);
    expect(created).toBe(true);
    expect(changed).toEqual(['amount']);
    expect(record.currentRev).toBe(2);
    expect(record.revisions[0].fields.amount?.value).toBe(200000);
    expect(currentRevision(record).fields.amount?.value).toBe(250000);
  });

  it('snapshots are copies, so later edits to the report cannot rewrite history', () => {
    const fields: Fields = { amount: { value: 1000, confidence: 1, source: 'typed' } };
    const a = publish(null, 'r1', fields, T0).record;
    fields.amount!.value = 9999;
    expect(a.revisions[0].fields.amount?.value).toBe(1000);
  });
});

describe('checkUse', () => {
  it('refuses an older version and names the current one', () => {
    const a = publish(null, 'r1', v1, T0).record;
    const b = publish(a, 'r1', v2, T1).record;
    expect(checkUse(b, 2)).toEqual({ ok: true });
    const old = checkUse(b, 1);
    expect(old.ok).toBe(false);
    if (!old.ok) {
      expect(old.current?.rev).toBe(2);
      expect(old.current?.fields.amount?.value).toBe(250000);
    }
  });

  it('allows an unversioned view only when there is no case', () => {
    expect(checkUse(null, undefined)).toEqual({ ok: true });
    const a = publish(null, 'r1', v1, T0).record;
    expect(checkUse(a, undefined)).toMatchObject({ ok: false, viewed: 0, current: { rev: 1 } });
  });

  it('refuses a numbered version whose case is gone', () => {
    expect(checkUse(null, 1)).toEqual({ ok: false, current: null, viewed: 1 });
  });
});

describe('steps', () => {
  it('a call without a reference stays pending, never done', () => {
    const a = recordCall(publish(null, 'r1', v1, T0).record, '   ', T1);
    const s = a.steps.find((x) => x.key === 'call1930')!;
    expect(s.status).toBe('called_pending');
    expect(stepStatusText(s)).toBe('Called, reference pending');
    expect(nextAction(a)).toBe('Add the 1930 reference number when you have it');
  });

  it('a reference is self-reported and does not close the bank step', () => {
    const a = recordCall(publish(null, 'r1', v1, T0).record, 'DEMO-1930-01', T1);
    const s = a.steps.find((x) => x.key === 'call1930')!;
    expect(s).toMatchObject({ status: 'reference_recorded', ref: 'DEMO-1930-01', refSource: 'self-reported', usedRev: 1 });
    expect(a.steps.find((x) => x.key === 'bank')!.status).toBe('todo');
    expect(nextAction(a)).toBe('Tell your bank, using its official app, website or branch');
  });

  it('correcting after reporting flags a follow-up and keeps the old reference', () => {
    const a = recordCall(publish(null, 'r1', v1, T0).record, 'DEMO-1930-01', T1);
    const b = publish(a, 'r1', v2, T1).record;
    expect(b.steps.find((x) => x.key === 'call1930')!.ref).toBe('DEMO-1930-01');
    expect(b.followUp).toBe('You reported version 1. Call 1930 again and give the corrected amount.');
  });

  it('no follow-up when the correction comes before any step', () => {
    const b = publish(publish(null, 'r1', v1, T0).record, 'r1', v2, T1).record;
    expect(b.followUp).toBeUndefined();
  });

  it('marking bank and portal done leaves nothing next', () => {
    let c = recordCall(publish(null, 'r1', v1, T0).record, 'X1', T1);
    c = markStep(c, 'bank', true, T1);
    c = markStep(c, 'portal', true, T1);
    expect(nextAction(c)).toBeNull();
    expect(markStep(c, 'bank', false, T1).steps.find((x) => x.key === 'bank')!.status).toBe('todo');
  });
});

describe('stale confirmation', () => {
  it('refuses facts edited from an older version than the saved one', () => {
    const a = publish(null, 'r1', v1, T0).record;
    const b = publish(a, 'r1', v2, T1, { baseRev: 1 }).record;
    const stale = publish(b, 'r1', v1, T1, { baseRev: 1 });
    expect(stale.conflict).toBe(true);
    expect(stale.created).toBe(false);
    expect(stale.record).toBe(b);
    expect(currentRevision(stale.record).fields.amount?.value).toBe(250000);
  });

  it('refuses when the editor knew of no case but one exists', () => {
    const a = publish(null, 'r1', v1, T0).record;
    expect(publish(a, 'r1', v2, T1, { baseRev: null }).conflict).toBe(true);
  });

  it('same facts from a stale editor are a harmless no-op, not a conflict', () => {
    const b = publish(publish(null, 'r1', v1, T0).record, 'r1', v2, T1).record;
    const r = publish(b, 'r1', v2, T1, { baseRev: 1 });
    expect(r.conflict).toBeUndefined();
    expect(r.created).toBe(false);
  });
});

describe('1930 reference across tabs and versions', () => {
  it('a reference added to a pending call keeps the version the call used', () => {
    const a = recordCall(publish(null, 'r1', v1, T0).record, '', T1);
    const b = publish(a, 'r1', v2, T1).record;
    const c = recordCall(b, 'DEMO-1930-01', T1);
    expect(c.steps.find((x) => x.key === 'call1930')).toMatchObject({ status: 'reference_recorded', usedRev: 1 });
  });

  it('saving the same reference again (retry or second tab) keeps the version the call used', () => {
    const a = recordCall(recordCall(publish(null, 'r1', v1, T0).record, '', T1), 'DEMO-1930-01', T1);
    const b = publish(a, 'r1', v2, T1).record;
    expect(recordCall(b, 'DEMO-1930-01', T1)).toBe(b);
    expect(b.steps.find((x) => x.key === 'call1930')!.usedRev).toBe(1);
  });

  it('a blank save from another tab does not wipe a recorded reference', () => {
    const a = recordCall(publish(null, 'r1', v1, T0).record, 'DEMO-1930-01', T1);
    expect(recordCall(a, '  ', T1)).toBe(a);
  });
});

describe('changedFields', () => {
  it('ignores confidence and source', () => {
    expect(changedFields(v1, { ...v1, bank: { value: 'HDFC Bank', confidence: 0.1, source: 'tap' } })).toEqual([]);
  });
  it('sees an added field', () => {
    expect(changedFields(v1, { ...v1, utr: { value: '123456789012', confidence: 1, source: 'typed' } })).toEqual(['utr']);
  });
});
