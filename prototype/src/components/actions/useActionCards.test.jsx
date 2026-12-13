import React from 'react';
import { act, create } from 'react-test-renderer';
import { afterEach, expect, it, vi } from 'vitest';
import { useActionCards } from './useActionCards';
import { newReport } from '../../lib/report';

vi.mock('../../lib/caseStore', () => ({ guardedCopy: vi.fn(), handOffIfCurrent: vi.fn() }));
vi.mock('../MissionController', () => ({ useMission: () => null }));

let api, tree;
function Host() {
  api = useActionCards({ report: newReport('en-IN'), onChange: () => {}, onSave: async () => {} }, 'en-IN');
  return <div>{api.cards}</div>;
}
afterEach(() => act(() => tree?.unmount()));

it('does not show an empty "Add details" card when nothing new was extracted', () => {
  act(() => { tree = create(<Host />); });
  act(() => api.offer([{ kind: 'fill_report', quotes: ['mere account se paise kat gaye'] }], ['mere account se paise kat gaye'], 'typed'));
  expect(tree.root.findAllByProps({ 'data-action': 'fill_report' })).toHaveLength(0);
});

it('shows the card when the message carries a new detail', () => {
  act(() => { tree = create(<Host />); });
  const said = 'I lost 25000 rupees';
  act(() => api.offer([{ kind: 'fill_report', quotes: [said] }], [said], 'typed'));
  expect(tree.root.findAllByProps({ 'data-action': 'fill_report' }).length).toBeGreaterThan(0);
});
