import { describe, expect, it } from 'vitest';
import fixture from './fixtures/mission-v1.json';
import { currentRevision, publish, type CaseRecord } from './case';
import { applyCommand, commandFor, containsCredential, missionSteps, planNext } from './missionCommands';
import { missionSnapshot, missionTotals } from './missionLedger';
import { parseMissionTurn } from './missionSpeech';
import type { MissionCommand, MissionSnapshot } from './mission';

const sample = fixture.snapshot as MissionSnapshot;
function fresh() {
  const { evidence, transactions, narrative, issues } = sample;
  return publish(null, sample.caseId, sample.fields, new Date(), { baseRev: null, ledger: { evidence, transactions, narrative, issues } }).record;
}
function bankCommand(c: CaseRecord, intent: MissionCommand['intent']) {
  return commandFor(c, intent, missionSteps(c).find(s => s.id === 'bank:SBI'));
}

describe('recovery mission', () => {
  it('records an unanswered 1930 call as an unsuccessful attempt and keeps reporting open', () => {
    const c = fresh();
    for (const text of [
      'I called 1930 but nobody answered.', 'I already called 1930. No one picked up.',
      'I called 1930 but they didn’t answer.', 'I called 1930 and the line kept ringing.',
      '1930 पर फोन किया लेकिन किसी ने नहीं उठाया।',
    ]) {
      const turn = parseMissionTurn(c, text, sample.transactions)!;
      expect(turn.message).toMatch(/unsuccessful attempt for 1930/);
      const next = applyCommand(c, turn.command!).record;
      const helpline = missionSteps(next).find(s => s.id === 'call1930')!;
      expect(helpline.state).toBe('busy');
      expect(helpline.reason).toBe('Could not get through');
      expect(helpline.reportedRev).toBeUndefined();
    }
    expect(parseMissionTurn(c, 'I already called 1930', sample.transactions)?.command?.args?.outcome).toBe('reported');
  });
  it('opens legacy cases without inventing a ledger or losing their reporting status', () => {
    const old = fixture.oldCase as CaseRecord;
    expect(missionSnapshot(old)).toMatchObject({ transactions: [], fields: old.revisions[0].fields });
    expect(missionSteps(old)[0]).toMatchObject({ state: 'reported', usedRev: 1 });
    expect(planNext(old).step?.id).toBe('bank');
  });
  it('projects only disputed INR debits, caps confirmed recoveries per debit and ignores unrelated credits', () => {
    const [one,two,credit] = sample.transactions;
    expect(missionTotals(sample.transactions)).toEqual(fixture.expected);
    expect(missionTotals([one,two,credit,{ ...credit, id:'refund', amountMinor:1050000, decision:'recovered', linkedDebitId:one.id }]))
      .toEqual({ grossMinor:1450000, recoveredMinor:1000000, outstandingMinor:450000 });
    expect(currentRevision(fresh()).fields.utr).toBeUndefined();
  });
  it('reads back the displayed row in both languages and changes a revision only on confirmation', () => {
    const c = fresh();
    for (const text of ['the ₹4,500 was mine','दूसरा वाला मेरा था']) {
      const turn = parseMissionTurn(c, text, sample.transactions)!;
      expect(turn.message).toContain('₹4,500');
      const { record, receipt } = applyCommand(c, turn.command!);
      expect(receipt).toMatchObject({ status:'applied', rev:2 });
      expect(missionSnapshot(record)?.fields).toMatchObject({ amount:{value:10000}, utr:{value:'000000000042'} });
      expect(missionSnapshot(record, 1)?.fields.amount?.value).toBe(14500);
      expect(applyCommand(record, turn.command!).receipt.status).toBe('duplicate');
      expect(applyCommand(record, { ...turn.command!,operationId:'another' }).receipt.status).toBe('stale');
    }
    expect(parseMissionTurn(c, 'the second one was not mine', sample.transactions)?.command).toBeUndefined();
    expect(parseMissionTurn(c, 'the ₹10,000 was mine', [sample.transactions[0],sample.transactions[0]])?.command).toBeUndefined();
  });
  it('versions a changed UTR at the same total and preserves the approved snapshot', () => {
    const c = fresh();
    const result = applyCommand(c, { ...commandFor(c,'review_row'),rowId:'row-1',args:{referenceLabel:'UTR',reference:'000000000043'} });
    expect(result.record.currentRev).toBe(2);
    expect(missionSnapshot(result.record)?.fields.amount).toEqual(sample.fields.amount);
    expect(missionSnapshot(result.record,1)?.transactions[0].reference?.value).toBe('000000000042');
    expect(missionSnapshot(result.record)?.transactions[0].reference?.value).toBe('000000000043');
  });
  it('persists an unknown handoff, checks expected state, allows intentional busy retries and scopes acknowledgement to bank', () => {
    const c = fresh();
    const op = bankCommand(c,'request_handoff');
    const requested = applyCommand(c, op).record;
    expect(planNext(requested).step?.state).toBe('handoff_requested');
    expect(applyCommand(requested, { ...op,operationId:'another' }).receipt.status).toBe('stale');
    const busy = applyCommand(requested, { ...bankCommand(requested,'record_outcome'),args:{outcome:'busy'} }).record;
    const retry = applyCommand(busy, bankCommand(busy,'request_handoff')).record;
    const result = applyCommand(retry, { ...bankCommand(retry,'record_outcome'),args:{outcome:'reported',reference:'DEMO-42',contactTime:'Yesterday at 5 pm'} });
    expect(result.record.steps.find(s => s.key === 'bank')).toMatchObject({status:'done',ref:'DEMO-42',contacts:[{contactTime:'Yesterday at 5 pm',usedRev:1}]});
    expect(result.record.steps[0].status).toBe('todo');
    expect(missionSnapshot(result.record)?.fields.utr).toBeUndefined();
    expect(planNext(result.record).step?.id).toBe('call1930');
  });
  it('rejects unknown fields, wrong case, unscoped targets and supplied destinations', () => {
    const c = fresh(), op = bankCommand(c,'request_handoff');
    for (const change of [{caseId:'elsewhere'},{intent:'dial'},{args:{url:'tel:100'}},{stepId:'arbitrary'},{expectedState:undefined}]) {
      expect(applyCommand(c,{...op,...change} as MissionCommand).record).toBe(c);
    }
    expect(parseMissionTurn(c,'call',sample.transactions)?.command).toBeUndefined();
    expect(parseMissionTurn(c,'yes',sample.transactions)?.command).toBeUndefined();
  });
  it('retains the previous recipient after cancelling a later draft handoff', () => {
    const c = fresh();
    const old = applyCommand(c, { ...bankCommand(c,'record_outcome'), args:{outcome:'reported',reference:'DEMO-42'} }).record;
    const corrected = applyCommand(old, parseMissionTurn(old,'the second was mine',sample.transactions)!.command!).record;
    const op = bankCommand(corrected,'request_handoff');
    const opened = applyCommand(corrected, op).record;
    const closed = applyCommand(opened,{ ...bankCommand(opened,'record_outcome'),args:{outcome:'not_reported'} }).record;
    expect(missionSteps(closed).find(s => s.id === 'bank:SBI')).toMatchObject({state:'reference_recorded',reportedRev:1,recipient:{reference:'DEMO-42'}});
    expect(applyCommand(closed,{...op,operationId:'stale-retry'}).receipt.status).toBe('stale');
  });
  it('keeps credential-bearing values out of case notes and acknowledgement fields', () => {
    expect(containsCredential('I entered my PIN when the caller asked.')).toBe(false);
    expect(containsCredential('My OTP is १२३४५६')).toBe(true);
    const c = fresh();
    expect(applyCommand(c,{ ...bankCommand(c,'record_outcome'),args:{outcome:'reported',reference:'OTP 123456'} }).record).toBe(c);
  });
});
