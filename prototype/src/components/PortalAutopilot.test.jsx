import React from 'react';
import { act, create } from 'react-test-renderer';
import { expect, it, vi } from 'vitest';
import fixture from '../lib/fixtures/mission-v1.json';
import { PortalAutopilot } from './PortalAutopilot';

it('identifies the saved case version used for rehearsal before a person chooses to share it', () => {
  const snapshot = { ...fixture.snapshot, rev: 7 };
  const fetch = vi.fn();
  vi.stubGlobal('fetch', fetch);
  let view;
  try {
    act(() => { view = create(<PortalAutopilot snapshot={snapshot} step={{ id: 'portal' }} say={() => {}} />); });
    const directions = view.root.findAllByType('p').map(p => p.children.join('')).join('\n');
    expect(directions).toContain('version 7 of this case');
    expect(directions).toContain('laptop simulator');
    expect(fetch).not.toHaveBeenCalled();
  } finally {
    if (view) act(() => view.unmount());
    vi.unstubAllGlobals();
  }
});
