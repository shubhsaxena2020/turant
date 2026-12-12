import { expect, it } from 'vitest';
import { localReply, OFFLINE, requestKind, spokenFacts } from './conversation';
import { speech } from './speech';
import { neuralVoice } from './voice';

it('answers a question without adding the mentioned bank or amount to the card', () => {
  expect(spokenFacts('Should I call SBI about 5000 rupees?', 'en-IN').ext).toEqual({});
  expect(spokenFacts('I lost 5000 rupees. Should I call SBI?', 'en-IN').ext.amount?.value).toBe(5000);
  expect(localReply('UTR kya hai?', '', 'Which bank?')).toMatch(/Unique Transaction Reference.*Which bank/);
  expect(localReply('Should I call my bank first?', '', '')).toMatch(/official app/);
  expect(localReply('Is this a scam?', '', '')).toMatch(/can.t verify/);
});
it('recognizes a real correction and never treats it as a bare no', () => {
  const fixed = spokenFacts('No, it was 3 pm yesterday.', 'en-IN', new Date(2026, 10, 21, 12));
  expect(fixed.corrected).toBe(true);
  expect(new Date(String(fixed.ext.time?.value)).getHours()).toBe(15);
  expect(Object.keys(fixed.ext)).toEqual(['time']);
});
it('keeps a correction spoken as a second sentence in the same turn', () => {
  const { ext } = spokenFacts('I lost Rs.1000 from my SBI account. Actually it was Rs.1500 paid through Google Pay.', 'en-IN');
  expect(ext.amount?.value).toBe(1500);
  expect(ext.paymentApp?.value).toBe('Google Pay');
});
it('repeats the actual previous words and changes the playback speed', () => {
  expect(localReply('Please repeat that', 'Which bank did you use?', 'When?')).toBe('Which bank did you use?');
  expect(requestKind('धीरे बोलिए')).toBe('slow');
  speech.slowDown();
  expect(neuralVoice.rate).toBe(0.8);
  neuralVoice.rate = 1;
});
it('respects refusal and marks an unavailable answer honestly', () => {
  expect(localReply("I'd rather not share it", '', 'What is your UTR?')).not.toContain('UTR');
  expect(localReply('Will it rain tomorrow?', '', 'Which bank?')).toBe(OFFLINE + ' Which bank?');
});
