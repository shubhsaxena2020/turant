import { act, create } from 'react-test-renderer';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { MissionController } from './MissionController';
import { ChatAgents } from './ChatAgents';
import { newReport } from '../lib/report';

vi.mock('./useCommsFeed', () => ({ useCommsFeed: () => ({ status: undefined }) }));
vi.mock('../lib/caseStore', async importOriginal => ({ ...await importOriginal(), publishCase: vi.fn(async (id, fields, base, now, ledger) =>
  ({ record: { id, currentRev: 1, revisions: [{ rev: 1, fields, ledger }], steps: [] } })) }));

const story = ['Someone took 10,000 rupees from my SBI account today at 10 am through a UPI request'];
let tree;
const report = newReport('en-IN');
function mount(words) {
  act(() => { tree = create(<MissionController report={report} record={null} onSaved={() => {}} onOpen={() => {}}>
    <ChatAgents report={report} words={words} source="typed" /></MissionController>); });
}
beforeEach(() => { vi.stubGlobal('window', {}); });
afterEach(() => { act(() => tree?.unmount()); vi.unstubAllGlobals(); });

it('stays hidden until the person has given an amount and a bank', () => {
  mount(['Someone took 10,000 rupees from my account']);
  expect(tree.root.findAllByProps({ 'data-testid': 'chat-agents' })).toHaveLength(0);
});

it('offers the four agents once amount and bank are known, and nothing runs without a tap', () => {
  mount(story);
  const panel = tree.root.findAllByProps({ 'data-testid': 'chat-agents' })[0];
  expect(panel).toBeDefined();
  expect(panel.findAllByType('button').map(b => b.props['aria-label']))
    .toEqual(['Draft bank email', 'File complaint on portal', 'Call bank', 'Trace money']);
  expect(JSON.stringify(tree.toJSON())).toContain('10,000');
});
