import { act, create } from 'react-test-renderer';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { FilingPacket } from './FilingPacket';
import fixture from '../lib/fixtures/mission-v1.json';

const mounted = [];
const click = async b => act(async () => { await b.props.onClick(); });
const button = (root, text) => root.findAllByType('button').find(b => b.children.includes(text));
const preview = root => root.findByProps({ 'data-testid': 'filing-preview' }).children.join('');
const onCopy = vi.fn();
const onHandoff = vi.fn();
function show(overrides = {}) {
  const props = { snapshot: structuredClone(fixture.snapshot), language: 'en',
    recipient: { channel: 'bank', bank: 'SBI' }, onCopy, onHandoff, ...overrides };
  let view;
  act(() => { view = create(<FilingPacket {...props} />); });
  mounted.push(view);
  return view.root;
}
beforeEach(() => {
  vi.resetAllMocks();
  vi.stubGlobal('navigator', { share: vi.fn() });
  vi.stubGlobal('window', { location: { assign: vi.fn() }, open: vi.fn() });
  vi.stubGlobal('document', { createElement: vi.fn() });
});
afterEach(() => {
  act(() => mounted.splice(0).forEach(view => view.unmount()));
  vi.unstubAllGlobals();
});

it('opens and switches previews without external effects, then copies exactly the visible index', async () => {
  const root = show();
  expect(preview(root)).toContain('₹14,500');
  await click(button(root, 'Evidence index'));
  expect(preview(root)).toContain('Synthetic alert 2');
  expect(onCopy).not.toHaveBeenCalled();
  expect(onHandoff).not.toHaveBeenCalled();
  onCopy.mockResolvedValue(true);
  await click(button(root, 'Copy document'));
  expect(onCopy).toHaveBeenCalledWith(1, preview(root), { channel: 'bank', bank: 'SBI' });
});

it('supplies only a known raw field value on a portal field-copy tap', async () => {
  const root = show({ recipient: { channel: 'portal' } });
  const copyId = root.findByProps({ 'aria-label': 'Copy Payment 1 · UTR' });
  expect(root.findAllByProps({ 'aria-label': 'Copy Payment 2 · Transaction reference' })).toHaveLength(0);
  await click(copyId);
  expect(onCopy).toHaveBeenCalledWith(1, '000000000042', { channel: 'portal', bank: undefined });
});

it.each(['Open in Gmail', 'Print / save PDF', 'Share document'])('checks the pinned revision before %s', async label => {
  const root = show();
  onHandoff.mockResolvedValue(false);
  await click(button(root, label));
  expect(onHandoff).toHaveBeenCalledWith(1, expect.any(Function), { channel: 'bank', bank: 'SBI' });
  expect(window.location.assign).not.toHaveBeenCalled();
  expect(window.open).not.toHaveBeenCalled();
  expect(document.createElement).not.toHaveBeenCalled();
  expect(navigator.share).not.toHaveBeenCalled();
  expect(root.findByProps({ role: 'status' }).children.join('')).toContain('current saved version');
});

it('opens Gmail with the formal branch-manager letter and handles a cancelled native share', async () => {
  const root = show();
  onHandoff.mockImplementation(async (_rev, go) => { go(); return true; });
  await click(button(root, 'Open in Gmail'));
  const mail = new URL(window.open.mock.calls[0][0]);
  expect(mail.host).toBe('mail.google.com');
  expect(mail.searchParams.get('su')).toContain('Complaint: unauthorised');
  expect(mail.searchParams.get('body')).toContain('The Branch Manager');
  expect(mail.searchParams.get('body')).toContain('RBI circular');
  navigator.share.mockRejectedValue(new DOMException('closed', 'AbortError'));
  await click(button(root, 'Share document'));
  expect(root.findByProps({ role: 'status' }).children).toEqual(['Sharing cancelled.']);
  expect(window.open).toHaveBeenCalledTimes(1);
});

it('keeps an ambiguous bank separate and passes the selected recipient into the guard', async () => {
  const snapshot = structuredClone(fixture.snapshot);
  snapshot.transactions[1].bank = 'ICICI';
  const root = show({ snapshot, recipient: { channel: 'bank', reference: 'UNSCOPED-REF' } });
  expect(button(root, 'Copy document')).toBeUndefined();
  act(() => root.findByType('select').props.onChange({ target: { value: '1' } }));
  expect(preview(root)).toContain('₹4,500');
  expect(preview(root)).not.toMatch(/SBI|UNSCOPED-REF/);
  await click(button(root, 'Copy document'));
  expect(onCopy.mock.calls[0][2]).toEqual({ channel: 'bank', bank: 'ICICI' });
});

it('opens a correction for a previously reported version and permits withdrawal of the last debit', async () => {
  const prior = structuredClone(fixture.snapshot);
  const snapshot = structuredClone(prior);
  snapshot.rev++;
  snapshot.transactions.filter(r => r.direction === 'debit').forEach(r => r.decision = 'legitimate');
  const root = show({ snapshot, prior, recipient: { channel: 'bank', bank: 'SBI', reference: 'DEMO-42' } });
  expect(preview(root)).toContain('Correction to my complaint');
  expect(preview(root)).toContain('DEMO-42');
  expect(preview(root)).not.toContain('DEMO-42 →');
  expect(preview(root)).toContain('Corrected disputed amount: ₹0');
  await click(button(root, 'Bank letter'));
  expect(button(root, 'Copy document')).toBeUndefined();
});
