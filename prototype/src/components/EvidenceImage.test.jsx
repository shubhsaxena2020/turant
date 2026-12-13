import React from 'react';
import { act, create } from 'react-test-renderer';
import { expect, it, vi } from 'vitest';
import { EvidenceImage } from './EvidenceImage';
import { brainFetch, brainResolver } from '../lib/brainResolver';

vi.mock('../lib/brainResolver', () => ({ brainFetch: vi.fn(), brainResolver: { resolve: vi.fn() } }));
it('keeps selecting a local receipt private and requires a second review before adding cropped values', async () => {
  const added = vi.fn(() => true);
  let view;
  act(() => { view = create(<EvidenceImage onAdd={added} />); });
  const file = new File([new Uint8Array([137, 80, 78, 71])], 'synthetic.png', { type: 'image/png' });
  act(() => view.root.findByType('input').props.onChange({ target: { files: [file], value: '' } }));
  expect(brainFetch).not.toHaveBeenCalled();
  expect(brainResolver.resolve).not.toHaveBeenCalled();
  act(() => view.root.findByType('img').props.onLoad({ currentTarget: { naturalWidth: 640, naturalHeight: 440 } }));
  brainResolver.resolve.mockResolvedValue('site');
  brainFetch.mockResolvedValue(Response.json({ amount: { value: '200.37', box: [10, 100, 500, 200] }, utr: { value: '000000000044', box: [10, 300, 600, 400] },
    time: { value:'12/12/2026 15:40', box:[12, 200, 500, 290] } }));
  await act(async () => { view.root.findByType('button').props.onClick(); await vi.waitFor(() => expect(brainFetch).toHaveBeenCalled()); });
  expect(view.root.findAllByType('svg')).toHaveLength(3);
  expect(added).not.toHaveBeenCalled();
  act(() => view.root.findByType('select').props.onChange({ target: { value: 'debit' } }));
  act(() => view.root.findAllByProps({ type: 'checkbox' }).forEach(input => input.props.onChange({ target: { checked: true } })));
  act(() => view.root.findAllByType('button')[1].props.onClick());
  const [ledger] = added.mock.calls[0];
  expect(ledger.evidence[0].kind).toBe('image');
  expect(ledger.transactions[0]).toMatchObject({ amountMinor: 20037, decision: 'pending', reference: { label: 'UTR', value: '000000000044' }, time:{text:'12/12/2026 15:40'} });
  expect(ledger.transactions[0].origins.find(o => o.field === 'reference').location).toContain('10, 300, 600, 400');
  expect(JSON.stringify(ledger)).not.toMatch(/blob:|data:image|synthetic.png/);
  act(() => view.unmount());
});
