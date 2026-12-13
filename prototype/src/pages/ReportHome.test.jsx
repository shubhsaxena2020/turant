import { act, create } from 'react-test-renderer';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { QuickActions, ReportHome } from './ReportHome';
import { intakeTopic } from '../lib/intakeTopics';
import { loadReports } from '../lib/storage';
import { newReport } from '../lib/report';
import { parse } from 'postcss';
import { readFileSync } from 'node:fs';

vi.mock('../lib/storage', () => ({ loadReports: vi.fn(async () => []) }));
vi.mock('../lib/caseStore', () => ({ loadCase: async () => null, onCaseChange: () => () => {} }));

let tree;
beforeEach(() => {
  vi.stubGlobal('location', new URL('http://localhost/report'));
  vi.stubGlobal('history', { pushState: vi.fn() });
  vi.stubGlobal('PopStateEvent', Event);
  vi.stubGlobal('dispatchEvent', () => true);
  vi.stubGlobal('window', { scrollTo: vi.fn() });
});
afterEach(() => { act(() => tree?.unmount()); vi.unstubAllGlobals(); });

it('routes all four navigation links and starts voice only on the microphone tap', () => {
  const speak = vi.fn();
  act(() => { tree = create(<QuickActions home onSpeak={speak} signedIn={false} />); });
  expect(tree.root.findAllByType('a').map(a => a.props.href)).toEqual(['/report?view=home', '/cases', 'tel:1930', '/signin']);
  expect(tree.root.findByProps({ 'aria-label': 'Quick actions' }).findAllByProps({ 'aria-current': 'page' }).at(-1).props.href).toContain('view=home');
  expect(speak).not.toHaveBeenCalled();
  tree.root.findByType('button').props.onClick();
  expect(speak).toHaveBeenCalledTimes(1);
  act(() => tree.update(<QuickActions account onSpeak={speak} signedIn />));
  expect(tree.root.findAllByType('a').at(-1).props.href).toBe('/profile');
});

it('opens guided intake with the selected topic and hides recent cases on an empty phone', async () => {
  await act(async () => { tree = create(<ReportHome onSpeak={() => {}} />); });
  expect(tree.root.findAllByProps({ id: 'recent-title' })).toHaveLength(0);
  const tiles = tree.root.findAll(el => el.type === 'a' && el.props.className === 'category-tile');
  expect(tiles).toHaveLength(5);
  for (const tile of tiles) {
    tile.props.onClick({ button: 0, preventDefault() {} });
    const target = new URL(history.pushState.mock.lastCall[2], location.origin);
    expect(target.pathname).toBe('/report');
    expect(target.searchParams.get('view')).toBe('intake');
    expect(intakeTopic(target.searchParams.get('topic')).label).toBe(tile.findByType('span').children[0]);
  }
});

it('opens the recent card and complaint for the same saved report', async () => {
  const report = newReport('en-IN', { sample: true });
  report.status = 'ready';
  loadReports.mockResolvedValueOnce([report]);
  await act(async () => { tree = create(<ReportHome onSpeak={() => {}} />); });
  tree.root.findByProps({ className: 'library-card history-card compact' }).props.onClick();
  expect(history.pushState.mock.lastCall[2]).toBe('/cases/' + report.id + '?view=detail');
  expect(tree.root.findAllByType('a').map(a => a.props.href)).toContain('/cases/' + report.id + '?view=complaint');
});

it('disables motion for the warm shell, including the microphone halo, when reduced motion is requested', () => {
  const sheet = parse(readFileSync(new URL('../warm.css', import.meta.url), 'utf8'));
  const reduced = sheet.nodes.find(rule => rule.type === 'atrule' && /prefers-reduced-motion:\s*reduce\)/.test(rule.params));
  const rule = reduced.nodes.find(node => node.selectors?.includes('.warm-ui *::after'));
  expect(rule.selectors).toContain('.warm-ui *');
  expect(rule.nodes.filter(d => d.value === 'none' && d.important).map(d => d.prop)).toEqual(['animation', 'transition']);
});
