const states = {
  sending: 'Sending the reviewed letter.', watching: 'The letter was sent. I am watching for a reply.',
  reply: 'A reply arrived. Open Communications to see the summary and any complaint reference.',
  watch_delayed: 'Reply checks are delayed.', unknown: 'The send outcome is unknown. Check Sent.',
  disconnected: 'Gmail is disconnected.', dialing: 'Starting the confirmed call.', listening: 'Listening to the support menu.',
  menu: 'I selected a support menu option.', holding: 'I am on hold for you.', human: 'I heard a representative answer.',
  bridging: 'I am connecting your phone.', bridged: 'Your phone connected. Your case summary is on screen.',
  finished: 'The call ended. Record what happened.', stopped: 'The call stopped. Review the activity.',
};
export const commsTool = { type: 'function', function: { name: 'communications_status',
  description: 'Read the latest email or phone mission step. Offer Communications to review the next action. Never place a call or send mail from this tool.',
  parameters: { type: 'object', properties: {}, additionalProperties: false } } };

export function commsStatus(mission) {
  const step = mission?.communication;
  if (!step || !Object.hasOwn(states, step.state)) return 'No communication activity is available. Review a saved case to start.';
  const prefix = ['ivr','outbox'].includes(step.provider) ? 'In the simulation: ' : step.selfOnly ? 'For your own contact: ' : '';
  return prefix + states[step.state];
}
