import React from 'react';
import { act, create } from 'react-test-renderer';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { ActionCard } from './ActionCard';
import { ACTIONS } from '../../lib/actionProposals';
import { newReport } from '../../lib/report';
import { guardedCopy, handOffIfCurrent } from '../../lib/caseStore';

vi.mock('../../lib/caseStore', () => ({ guardedCopy: vi.fn(), handOffIfCurrent: vi.fn() }));
const report = newReport('en-IN');
const amount = { value: 2700, confidence: 1, source: 'typed' };
report.fields.bank = { value: 'SBI', confidence: 1, source: 'typed' };
const onSave = vi.fn(async () => {});
const onChange = vi.fn();
const onDismiss = vi.fn();
const renderers = [];
function card(kind) {
  let view;
  act(() => { view = create(<ActionCard report={report} proposal={{ kind }} fields={{ amount, bank: { ...report.fields.bank, value: 'HDFC Bank' } }}
    onSave={onSave} onChange={onChange} onDismiss={onDismiss} />); });
  renderers.push(view);
  return view.root;
}
const button = (root, label) => root.findAllByType('button').find(b => b.children.includes(label));
beforeEach(() => {
  vi.clearAllMocks();
  vi.stubGlobal('navigator', { share: vi.fn() });
  vi.stubGlobal('document', { createElement: vi.fn() });
});
afterEach(() => {
  act(() => renderers.splice(0).forEach(view => view.unmount()));
  vi.unstubAllGlobals();
});

it('receiving, rendering, and dismissing every proposal has zero external effects', () => {
  for (const kind of ACTIONS) {
    const root = card(kind);
    act(() => button(root, 'Dismiss').props.onClick());
  }
  expect(onDismiss).toHaveBeenCalledTimes(ACTIONS.length);
  for (const effect of [onSave, onChange, guardedCopy, handOffIfCurrent, navigator.share, document.createElement]) {
    expect(effect).not.toHaveBeenCalled();
  }
});

it('writes only checked fields on the confirmation click', () => {
  const root = card('fill_report');
  act(() => root.findAllByType('input')[1].props.onChange({ target: { checked: false } }));
  expect(onChange).not.toHaveBeenCalled();
  act(() => button(root, 'Confirm selected details').props.onClick());
  expect(onChange).toHaveBeenCalledTimes(1);
  expect(onChange.mock.calls[0][0].fields).toEqual({ bank: report.fields.bank, amount });
  expect(report.fields.amount).toBeUndefined();
});

it('requires a tap to prepare a complaint, and another to use the portal or copy a field', () => {
  const root = card('portal_complaint');
  expect(root.findAllByType('a')).toHaveLength(0);
  act(() => button(root, 'Prepare complaint draft').props.onClick());
  expect(root.findByType('a').props).toMatchObject({ href: 'https://cybercrime.gov.in', target: '_blank' });
  expect(button(root, 'Copy bank')).toBeDefined();
  expect(guardedCopy).not.toHaveBeenCalled();
});

it('requires a separate tap for a mail draft after the preview', async () => {
  const root = card('bank_dispute');
  act(() => button(root, 'Prepare bank letter').props.onClick());
  expect(handOffIfCurrent).not.toHaveBeenCalled();
  handOffIfCurrent.mockResolvedValueOnce({ status: 'copied' });
  await act(async () => button(root, 'Open email draft').props.onClick());
  expect(handOffIfCurrent).toHaveBeenCalledTimes(1);
});

it('saves the confirmed snapshot only on a save tap and reports a storage failure honestly', async () => {
  const root = card('save_case');
  onSave.mockRejectedValueOnce(new Error('Storage unavailable'));
  await act(async () => button(root, 'Save case on this device').props.onClick());
  expect(onSave).toHaveBeenCalledWith(report);
  expect(root.findByProps({ role: 'status' }).children).toEqual(['Storage unavailable']);
  await act(async () => button(root, 'Save case on this device').props.onClick());
  expect(root.findByProps({ role: 'status' }).children).toEqual(['Case saved on this device.']);
});

it('starts native sharing on the share tap and offers WhatsApp if unavailable', async () => {
  const root = card('share_family');
  navigator.share.mockRejectedValueOnce(new Error('unavailable'));
  await act(async () => button(root, 'Choose who to share with').props.onClick());
  expect(navigator.share).toHaveBeenCalledTimes(1);
  expect(root.findByType('a').props.href).toMatch(/^https:\/\/wa\.me\/\?text=/);
});
