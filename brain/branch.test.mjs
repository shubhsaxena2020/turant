import test from 'node:test';
import assert from 'node:assert/strict';
import { findBranch, parseCsvLine, matches } from './branch.mjs';

const HEAD = 'BANK,IFSC,BRANCH,CENTRE,DISTRICT,STATE,ADDRESS,CONTACT,IMPS,RTGS,CITY,ISO3166,NEFT,MICR,UPI,SWIFT';
const SBI = 'State Bank of India,SBIN0003467,KAKADEO KANPUR,KANPUR,KANPUR,UTTAR PRADESH,"431 BY 24B,H BLOCK,KAKADEO,PIN208025",,true,true,KANPUR NAGAR,IN-UP,true,208002044,true,';
const OTHER = 'State Bank of India,SBIN0016440,VIJAY NAGAR,KANPUR,KANPUR,UTTAR PRADESH,"117/P/578, NAMAK FACTORY CHAURAHA, KAKADEO, KANPUR",,true,true,KANPUR,IN-UP,true,208002106,true,';
const HDFC = 'HDFC Bank,HDFC0001111,KAKADEO,KANPUR,KANPUR,UTTAR PRADESH,"12 KAKADEO, KANPUR",,true,true,KANPUR,IN-UP,true,,true,';
const dataset = async () => [HEAD, SBI, OTHER, HDFC].join('\n');
const live = (rows) => async (ifsc) => { const f = parseCsvLine(rows.find((r) => r.includes(ifsc))); return { bank: f[0], ifsc: f[1], branch: f[2], centre: f[3], district: f[4], state: f[5], address: f[6], city: f[10] }; };

test('csv line keeps commas inside quotes', () => assert.equal(parseCsvLine(SBI)[6], '431 BY 24B,H BLOCK,KAKADEO,PIN208025'));

test('SBI Kakadeo Kanpur resolves to the branch named Kakadeo, not the one that only mentions it in its address', async () => {
  const r = await findBranch({ bank: 'SBI', place: 'Kakadeo', city: 'Kanpur' }, { dataset, verify: live([SBI, OTHER, HDFC]) });
  assert.equal(r.ok, true);
  assert.equal(r.branch.ifsc, 'SBIN0003467');
});

test('a different city or an unknown place returns nothing', async () => {
  assert.equal((await findBranch({ bank: 'SBI', place: 'Kakadeo', city: 'Lucknow' }, { dataset, verify: live([SBI]) })).ok, false);
  assert.equal((await findBranch({ bank: 'SBI', place: 'Nowhereville', city: 'Kanpur' }, { dataset, verify: live([SBI]) })).ok, false);
});

test('a candidate whose live Razorpay record does not name the place and city is rejected', async () => {
  const wrong = async () => ({ bank: 'State Bank of India', ifsc: 'SBIN0003467', branch: 'HAZRATGANJ', centre: 'LUCKNOW', district: 'LUCKNOW', state: 'UP', address: 'LUCKNOW', city: 'LUCKNOW' });
  assert.deepEqual(await findBranch({ bank: 'SBI', place: 'Kakadeo', city: 'Kanpur' }, { dataset, verify: wrong }), { ok: false, reason: 'none' });
  assert.deepEqual(await findBranch({ bank: 'SBI', place: 'Kakadeo', city: 'Kanpur' }, { dataset, verify: async () => null }), { ok: false, reason: 'none' });
});

test('without a bank, two branches are reported as ambiguous, never guessed', async () => {
  const r = await findBranch({ place: 'Kakadeo', city: 'Kanpur' }, { dataset, verify: live([SBI, OTHER, HDFC]) });
  assert.equal(r.ok, false);
  assert.equal(r.reason, 'ambiguous');
});

test('matches needs both the place and the city', () => {
  assert.equal(matches({ branch: 'KAKADEO KANPUR', address: '', city: 'KANPUR' }, 'kakadeo', 'kanpur'), true);
  assert.equal(matches({ branch: 'KAKADEO KANPUR', address: '', city: 'KANPUR' }, 'kakadeo', 'pune'), false);
});
