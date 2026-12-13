import { act, create } from 'react-test-renderer';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { MissionController, useMission } from './MissionController';
import { MissionPanel } from './MissionPanel';
import { publish } from '../lib/case';
import { newReport } from '../lib/report';
import { singleDebitDraft } from '../lib/singleDebit';

vi.mock('../lib/useListen', async importOriginal => ({ ...await importOriginal(), useListen: () => ({}) }));
vi.mock('./useCommsFeed', () => ({ useCommsFeed: () => ({
  status: { demo: true, simulatedAddress: 'case-owner@example.invalid' }
}) }));

const ui = { speakLang: 'en-IN', say: vi.fn() };
let tree, mission;
function Panel() {
  mission = useMission();
  return <MissionPanel ui={ui} onNew={() => {}} onCurrent={() => {}} />;
}
function region(name) { return tree.root.findAllByProps({ 'aria-label': name }).filter(el => el.type === 'section' || el.type === 'div'); }
function button(name) { return tree.root.findAllByType('button').find(b => b.children.includes(name)); }
beforeEach(() => {
  vi.stubGlobal('fetch', vi.fn(() => { throw Error('Unexpected network request'); }));
  vi.stubGlobal('window', {});
  const report = newReport('en-IN');
  const { fields, ledger } = singleDebitDraft(report, '₹15,000 debited from my ICICI account to sample@ybl', 'typed');
  const record = publish(null, report.id, fields, new Date(), { baseRev: null, ledger, trailLeads: { host: 'example.invalid' } }).record;
  act(() => { tree = create(<MissionController report={report} record={record} onSaved={() => {}} onOpen={() => {}}><Panel /></MissionController>); });
});
afterEach(() => {
  act(() => tree?.unmount());
  expect(fetch).not.toHaveBeenCalled();
  vi.unstubAllGlobals();
});

it('opens each agent from its one button without authorizing an action', () => {
  const area = region('Agents')[0];
  expect(area.findAllByType('button').map(b => b.props['aria-label']))
    .toEqual(['Money trail', 'Portal autopilot', 'Email my bank', 'Call my bank']);
  for (const [label, expected] of [['Money trail', 'Where your money went'], ['Portal autopilot', 'Portal autopilot'],
    ['Email my bank', 'Communications agent'], ['Call my bank', 'Communications agent']]) {
    act(() => area.findByProps({ 'aria-label': label }).props.onClick());
    expect(region(expected)).toHaveLength(1);
    expect(region('Exact action for confirmation')).toHaveLength(0);
  }
  expect(button('Review call and bridge')).toBeDefined();
});

it('answers hold and reply questions using activity from the requested channel', async () => {
  const props = tree.root.findByType(MissionController).props;
  const record = { ...props.record, communications: [
    { id: 'p', kind: 'phone', provider: 'ivr', bank: 'ICICI', rev: 1, state: 'holding', message: 'Waiting on hold.' },
    { id: 'e', kind: 'email', provider: 'outbox', bank: 'ICICI', rev: 1, state: 'reply', message: 'A reply arrived.' },
  ] };
  act(() => tree.update(<MissionController {...props} record={record} />));
  await act(async () => { expect(await mission.hear('are you still on hold')).toContain('Waiting on hold.'); });
  expect(button('Review call and bridge')).toBeDefined();
  await act(async () => { expect(await mission.hear('did my bank reply')).toContain('A reply arrived.'); });
  expect(button('Send from Turant (demo outbox)')).toBeDefined();
});

it('keeps blocking and 1930 first and shows one consent card alongside the 1930 script', () => {
  expect(button('Dial 1930')).toBeDefined();
  expect(region('Where your money went')).toHaveLength(0);
  act(() => button('Show 1930 script').props.onClick());
  expect(region('Where your money went')).toHaveLength(1);
  expect(button('Allow these public lookups')).toBeDefined();
  expect(region('Portal autopilot')).toHaveLength(0);
});

it('opens portal review by speech and retains the manual guide', async () => {
  await act(async () => { await mission.hear('fill the portal for me'); });
  expect(region('Portal autopilot')).toHaveLength(1);
  expect(button('Yes, proceed: fill the complaint form on my laptop')).toBeDefined();
  expect(tree.root.findAllByType('summary').some(s => s.children.includes('Fill it myself'))).toBe(true);
  expect(button('Read field')).toBeDefined();
});

it('selects the matching simulator by speech or by tapping a bank-letter action', async () => {
  await act(async () => { await mission.hear('email my bank'); });
  expect(region('Communications agent')).toHaveLength(1);
  expect(button('Send from Turant (demo outbox)')).toBeDefined();
  act(() => button('Call my bank for me').props.onClick());
  expect(button('Review call and bridge')).toBeDefined();
  act(() => button('Email this letter').props.onClick());
  expect(button('Send from Turant (demo outbox)')).toBeDefined();
  expect(region('Exact action for confirmation')).toHaveLength(0);
});

it('routes a trail question and brain proposals to the same review cards', async () => {
  await act(async () => { await mission.hear('where did my money go'); });
  expect(region('Where your money went')).toHaveLength(1);
  for (const [intent, name] of [['portal_autopilot', 'Portal autopilot'], ['communications', 'Communications agent'], ['money_trail', 'Where your money went']]) {
    act(() => mission.openOffer({ kind: 'mission', intent }));
    expect(region(name)).toHaveLength(1);
  }
});

it('opens the trail from a spoken request in a saved case that predates trail findings', async () => {
  const props = tree.root.findByType(MissionController).props;
  const record = structuredClone(props.record);
  delete record.revisions[0].trail;
  act(() => tree.update(<MissionController {...props} record={record} />));
  await act(async () => { expect(await mission.hear('where did my money go')).toContain('Yes Bank'); });
  expect(region('Where your money went')).toHaveLength(1);
});

it('asks which bank instead of printing a placeholder bank name when none is known', () => {
  act(() => tree.unmount());
  const report = newReport('en-IN');
  const { fields, ledger } = singleDebitDraft(report, 'mera UPI se 5000 rupaye kat gaye, kisi ne paise bheje ka request bola tha', 'typed');
  const record = publish(null, report.id, fields, new Date(), { baseRev: null, ledger, trailLeads: { host: 'example.invalid' } }).record;
  act(() => { tree = create(<MissionController report={report} record={record} onSaved={() => {}} onOpen={() => {}}><Panel /></MissionController>); });
  const text = JSON.stringify(tree.toJSON());
  expect(text).not.toMatch(/your bank · |"your bank"/i);
  expect(text).toContain('Which bank?');
});
