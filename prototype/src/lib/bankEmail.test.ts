import { describe, expect, it, vi } from 'vitest';
import { gmailComposeUrl, lookupIfsc, maskAccount, mailtoUrl, openInGmail, parseBranchHints, sbiBranchEmail, GMAIL_URL_LIMIT } from './bankEmail';

describe('bank email helpers', () => {
  it('parses IFSC, branch and account tail', () => {
    expect(parseBranchHints(['My IFSC is sbin0000691 and account ends 4521.'])).toMatchObject({ ifsc: 'SBIN0000691', accountTail: '4521' });
    expect(parseBranchHints(['I bank at Hazratganj branch, account number 123456789012']).branch).toBe('Hazratganj');
    expect(parseBranchHints(['account number 123456789012']).accountTail).toBe('9012');
    expect(parseBranchHints(['nothing here'])).toEqual({});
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
