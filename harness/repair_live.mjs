import { repairUtterance, routerRepair } from '../brain/repair.mjs';

const cases = [
  ['How much money did you lose?', 'I lost five thousand no sorry four thousand five hundred rupees', ['4500', 'four thousand five hundred']],
  ['Which bank?', 'it was ex is bank account through phone pay', ['Axis']],
  ['When did it happen?', 'yesterday around 7 actually 8 in the evening from my essbeeai account', ['SBI']],
  ['How much money did you lose?', 'paanch hajaar nahi saade chaar hajaar gaye', ['4500', 'saade chaar']],
  ['Which bank?', 'hdfc nahi icici bank tha', ['ICICI']],
  ['How did they contact you?', 'they called saying my kay why see is expiring', ['KYC']],
  ['Which app did you pay with?', 'google pay i mean phone pe', ['PhonePe']],
  ['How much money did you lose?', 'twenty five thousand rupees', ['25']],
  ['What happened?', 'someone sent me a link and took money from my you pee eye', ['UPI']],
  ['When did it happen?', 'on the eleventh december at 7 pm', ['11']],
];

const repair = routerRepair({ baseUrl: 'http://127.0.0.1:20128', apiKey: process.env.NINEROUTER_API_KEY });
for (const [question, heard, expected] of cases) {
  const input = { question, heard };
  const start = performance.now();
  const output = await repair(input);
  const ms = Math.round(performance.now() - start);
  const accepted = await repairUtterance(input, () => output);
  const match = expected.some(value => output?.toLowerCase().replace(/(\d),(\d)/g, '$1$2').includes(value.toLowerCase()));
  console.log(JSON.stringify({ heard, ms, output, match, accepted: accepted !== null }));
}
