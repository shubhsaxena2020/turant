import { describe, expect, it, vi } from 'vitest';
import { findBranchIfsc, gmailComposeUrl, lookupIfsc, maskAccount, mailtoUrl, openInGmail, parseBranchHints, sbiBranchEmail, GMAIL_URL_LIMIT } from './bankEmail';

describe('bank email helpers', () => {
  it('parses IFSC, branch and account tail', () => {
    expect(parseBranchHints(['My IFSC is sbin0000691 and account ends 4521.'])).toMatchObject({ ifsc: 'SBIN0000691', accountTail: '4521' });
    expect(parseBranchHints(['I bank at Hazratganj branch, account number 123456789012']).branch).toBe('Hazratganj');
    expect(parseBranchHints(['account number 123456789012']).accountTail).toBe('9012');
    expect(parseBranchHints(['nothing here'])).toEqual({});
  });
  it('parses a branch place and city from English and Hindi phrases', () => {
    expect(parseBranchHints(['SBI Kakadeo, Kanpur'])).toEqual({ bank: 'SBI', place: 'Kakadeo', city: 'Kanpur' });
    expect(parseBranchHints(['Kakadeo branch Kanpur'])).toMatchObject({ branch: 'Kakadeo', place: 'Kakadeo', city: 'Kanpur' });
    expect(parseBranchHints(['branch Kakadeo, Kanpur'])).toEqual({ place: 'Kakadeo', city: 'Kanpur' });
    expect(parseBranchHints(['HDFC Bank Kakadeo branch, Kanpur'])).toMatchObject({ bank: 'HDFC', place: 'Kakadeo', city: 'Kanpur' });
    expect(parseBranchHints(['काकादेव शाखा कानपुर'])).toEqual({ place: 'काकादेव', city: 'कानपुर' });
    expect(parseBranchHints(['एसबीआई काकादेव कानपुर'])).toEqual({ bank: 'SBI', place: 'काकादेव', city: 'कानपुर' });
    expect(parseBranchHints(['yes, sure'])).toEqual({});
  });
  it('fills an IFSC from a branch place only when the answer names that place and city', async () => {
    const good = { ok: true, branch: { bank: 'State Bank of India', branch: 'KAKADEO KANPUR', city: 'KANPUR NAGAR', state: 'UTTAR PRADESH', address: '431 BY 24B,H BLOCK,KAKADEO,PIN208025', ifsc: 'SBIN0003467' } };
    const via = (_: unknown) => ({ run: async (_r: string, send: (u: string) => Promise<unknown>) => send('/api/branch') }) as never;
    const reply = (body: unknown, status = 200) => async () => new Response(JSON.stringify(body), { status });
    const hints = { bank: 'SBI', place: 'Kakadeo', city: 'Kanpur' };
    expect((await findBranchIfsc(hints, via(good), reply(good)))?.ifsc).toBe('SBIN0003467');
    expect(sbiBranchEmail('SBIN0003467')).toBe('sbi.03467@sbi.co.in');
    const wrongCity = { ok: true, branch: { ...good.branch, branch: 'HAZRATGANJ', city: 'LUCKNOW', address: 'LUCKNOW' } };
    expect(await findBranchIfsc(hints, via(wrongCity), reply(wrongCity))).toBeNull();
    expect(await findBranchIfsc(hints, via(0), reply({ ok: false, reason: 'ambiguous' }))).toBeNull();
    expect(await findBranchIfsc({ place: 'Kakadeo' }, via(0), reply(good))).toBeNull();
    expect(await findBranchIfsc(hints, via(0), reply({}, 503))).toBeNull();
  });
  it('builds the SBI pattern only for SBI', () => {
    expect(sbiBranchEmail('SBIN0001234')).toBe('sbi.01234@sbi.co.in');
    expect(sbiBranchEmail('HDFC0001234')).toBe('');
    expect(sbiBranchEmail('')).toBe('');
  });
  it('masks the account number', () => {
    expect(maskAccount('4521')).toBe('XXXX4521');
    expect(maskAccount('123456789012')).toBe('XXXX9012');
    expect(maskAccount()).toBe('');
  });
  it('builds Gmail and mailto links', () => {
    const u = gmailComposeUrl({ to: 'a@b.com', cc: 'c@d.com', subject: 'Hi there', body: 'l1\nl2 & more' });
    expect(u).toContain('to=a%40b.com'); expect(u).toContain('cc=c%40d.com'); expect(u).toContain('su=Hi%20there');
    expect(u).toContain('body=l1%0Al2%20%26%20more');
    expect(mailtoUrl({ to: 'a@b.com', subject: 's', body: 'x\ny' })).toBe('mailto:a@b.com?subject=s&body=x%0Ay');
  });
  it('keeps a very long body under the URL limit', () => {
    const open = vi.fn();
    openInGmail({ to: 'a@b.com', subject: 's', body: 'word '.repeat(2000) }, open);
    expect(open.mock.calls[0][0].length).toBeLessThanOrEqual(GMAIL_URL_LIMIT);
  });
  it('falls back to null when lookup fails or IFSC is missing', async () => {
    expect(await lookupIfsc('')).toBeNull();
    expect(await lookupIfsc('SBIN0000691', (async () => { throw new Error('x'); }) as never)).toBeNull();
    expect(await lookupIfsc('SBIN0000691', (async () => ({ ok: false })) as never)).toBeNull();
    expect(await lookupIfsc('sbin0000691', (async () => ({ ok: true, json: async () => ({ BANK: 'State Bank of India', BRANCH: 'X', CITY: 'Y', STATE: 'Z' }) })) as never)).toMatchObject({ ifsc: 'SBIN0000691', branch: 'X' });
  });
});

import { parseBranchHints as parseSpoken } from './bankEmail';
import { it as itSpoken, expect as expectSpoken } from 'vitest';
itSpoken('reads "my branch is <place>, <city>" in English and Hinglish', () => {
  expectSpoken(parseSpoken(['Someone took 10000 rupees from my SBI account. My branch is Kakadeo, Kanpur'])).toMatchObject({ bank: 'SBI', place: 'Kakadeo', city: 'Kanpur' });
  const hinglish = parseSpoken(['mera branch Kakadeo Kanpur hai']);
  expectSpoken(hinglish).toMatchObject({ place: 'Kakadeo', city: 'Kanpur' });
  expectSpoken(hinglish.branch).toBeUndefined();
});
