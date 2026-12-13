import React, { useState } from 'react';
import { act, create } from 'react-test-renderer';
import { expect, it, vi } from 'vitest';
import { EvidenceReview } from './EvidenceReview';
import { emptyLedger } from '../lib/mission';
import { evidenceTotals } from '../lib/evidence';

const buttons = (view, text) => view.root.findAllByType('button').filter(b => b.children.includes(text));
const click = (view, text, index = 0) => act(() => buttons(view, text)[index].props.onClick());
const change = (field, value) => act(() => field.props.onChange({ target: { value } }));
function mount() {
  const edited = vi.fn();
  function Host() {
    const [ledger, update] = useState(emptyLedger);
    return <EvidenceReview ledger={ledger} onChange={next => { edited(next); update(next); }} />;
  }
  let view;
  act(() => { view = create(<Host />); });
  return { view, edited, latest: () => edited.mock.lastCall[0] };
}

it('runs fictional alerts through intake, exposes sources, amends a debit and edits a reference at the same total', () => {
  const { view, edited, latest } = mount();
  click(view, 'Try fictional alerts');
  expect(edited).not.toHaveBeenCalled();
  click(view, 'Read evidence');
  expect(latest().transactions).toHaveLength(3);
  expect(view.root.findAllByType('summary')[0].children).toContain('2 sources');
  expect(latest().evidence.every(e => e.label === 'Fictional sample alert')).toBe(true);
  click(view, 'Dispute this debit'); click(view, 'Dispute this debit', 1);
  expect(evidenceTotals(latest()).grossMinor).toBe(1450000);
  click(view, 'This payment was mine', 1);
  expect(evidenceTotals(latest()).grossMinor).toBe(1000000);
  const original = latest().transactions[0];
  click(view, 'Correct reference');
  change(view.root.findByProps({ autoComplete: 'off' }), '000000000056');
  click(view, 'Use this reference');
  const corrected = latest().transactions[0];
  expect(corrected.id).toBe(original.id);
  expect(corrected.reference.value).toBe('000000000056');
  expect(original.reference.value).toBe('000000000041');
  expect(evidenceTotals(latest()).grossMinor).toBe(1000000);
  act(() => view.unmount());
});

it('keeps CSV errors outside the case and accepts a manual debit with no reference', () => {
  const { view, edited, latest } = mount();
  change(view.root.findByType('select'), 'csv');
  change(view.root.findByType('textarea'), 'Amount,Balance\n50,999');
  click(view, 'Read evidence');
  expect(edited).not.toHaveBeenCalled();
  expect(view.root.findByProps({ role: 'status' }).children.join('')).toMatch(/Debit column/);
  change(view.root.findByType('select'), 'manual');
  change(view.root.findByProps({ inputMode: 'decimal' }), '५४.०३');
  click(view, 'Add payment for review');
  expect(latest().transactions[0]).toMatchObject({ amountMinor: 5403, reference: null, decision: 'pending' });
  expect(latest().evidence[0].kind).toBe('manual');
  click(view, 'Dispute this debit');
  expect(evidenceTotals(latest()).grossMinor).toBe(5403);
  act(() => view.unmount());
});
