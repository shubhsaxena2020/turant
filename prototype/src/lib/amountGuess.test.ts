import { expect, it } from 'vitest';
import { interpret } from './answer';
import { amountDialogue, guessPrompt, withoutAmountGuesses } from './amountGuess';
import { extractFields } from './extract';

it.each([
  ['ten thousand', 10000], ['10 thousand', 10000], ['das hazaar', 10000], ['दस हज़ार', 10000],
  ['dedh lakh', 150000], ['ek lakh bees hazaar', 120000], ['5k', 5000], ['fifty five hundred', 5500],
  ['rupees two thousand five hundred', 2500],
] as const)('normalizes %s to the same numeric field in a story and a direct answer', (text, value) => {
  expect(extractFields(text).amount?.value).toBe(value);
  expect(interpret(text, 'amount')).toMatchObject({ kind: 'value', ext: { amount: { value } } });
});

it.each(['lengthy', 'tan thousand', 'then thousand', 'ten tousand'])('isolates the guess for %s', text => {
  expect(extractFields(text, { hint: 'amount' }).amount).toBeUndefined();
  expect(interpret(text, 'amount')).toMatchObject({ kind: 'guess', ext: { amount: { value: 10000 } } });
  expect(interpret(text, 'utr').kind).toBe('miss');
  expect(amountDialogue(text, 'How much money was taken?')).toEqual({ confirmed: false, reply: guessPrompt });
  expect(amountDialogue(text, 'How much money was taken? And which bank was it?')).toBeUndefined();
  expect(amountDialogue(text, 'Was it ₹2,000?')).toBeUndefined();
});

it('requires a direct affirmation and removes the candidate from model input', () => {
  expect(amountDialogue('yes', guessPrompt)?.confirmed).toBe(true);
  expect(amountDialogue('yes, but no', guessPrompt)?.confirmed).toBeFalsy();
  expect(amountDialogue('no', guessPrompt)?.confirmed).toBe(false);
  expect(amountDialogue('yes', 'How much money was taken?')).toBeUndefined();
  expect(amountDialogue('lengthy', 'How much help would you like?')).toBeUndefined();
  expect(amountDialogue('it was ten tousand', 'How much did you send?')?.reply).toBe(guessPrompt);
  expect(withoutAmountGuesses([{ role: 'user', content: 'then thousand' }, { role: 'assistant', content: guessPrompt }])[0].content).not.toContain('thousand');
  expect(amountDialogue('a lengthy delay', 'How much was it?')).toBeUndefined();
  expect(withoutAmountGuesses([{ role: 'assistant', content: guessPrompt }])[0].content).not.toContain('10,000');
});
