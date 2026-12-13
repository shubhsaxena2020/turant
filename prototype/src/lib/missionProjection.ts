import type { CaseRecord } from './case';
import { missionSteps } from './missionCommands';
import { missionSnapshot } from './missionLedger';

export function missionProjection(c: CaseRecord) {
  const activity = c.portalActivity;
  const last = c.communications?.slice(-1)[0];
  const snapshot = missionSnapshot(c)!;
  return { rev: c.currentRev, rowCount: snapshot.transactions.length,
    ...(snapshot.trail?.routing?.source && { trailHandle: snapshot.trail.handle }),
    ...(last && { communication: { provider: last.provider, state: last.state, selfOnly: last.selfOnly } }),
    ...(activity?.rev === c.currentRev && !activity.ended && Date.now() - Date.parse(activity.at) < 60000 &&
      { portal: { mode: activity.mode, phase: activity.phase } }),
    steps: missionSteps(c).slice(0, 12).map(s => ({ channel: s.recipient.channel, state: s.state })) };
}
export type MissionProjection = ReturnType<typeof missionProjection>;

// A remote interpreter needs action vocabulary only. Arbitrary evidence, names, identifiers,
// balances and earlier read-backs stay on the device even when pasted into a conversation.
const vocabulary = new Set(('i me my it the a an for to of on from please can could would you help show see tell check again return ' +
  'where what which how did go money trace receiving left next resume start review correct change remove keep first second third fourth payment debit ' +
  'withdraw mine dispute disputed amount total prepare put together get make open draft write letter paperwork document documents packet worksheet ' +
  'evidence transaction transactions bank portal autopilot fill helpline report reported call called contact contacted busy acknowledgement reference number ' +
  'already record outcome save need send file filing complaint follow up status pending skipped missing investigate response email replies reply phone hold agent communications ' +
  'मेरा मेरी था दूसरा पहला अगला बैंक शिकायत दिखाओ करो भुगतान बाकी है क्या').split(' '));

export function missionRequest(text: string) {
  const words = text.toLowerCase().match(/[\p{L}\p{M}]+/gu) ?? [];
  return words.filter(w => vocabulary.has(w)).slice(0, 48).join(' ') || 'Review my case';
}
