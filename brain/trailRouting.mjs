import handles from '../prototype/shared/trail-handles.json' with { type: 'json' };

export const trailTool = {
  type: 'function', function: { name: 'money_trail', description: 'Read the saved UPI routing lead. Never infer the beneficiary account bank or a freeze from a handle.',
    parameters: { type: 'object', properties: {}, additionalProperties: false } },
};

export function trailSummary(handle) {
  const row = Object.hasOwn(handles, handle) && handles[handle];
  return row ? `NPCI lists ${row.app} and PSP ${row.psp} for @${handle}. The account-holding bank needs payment evidence.`
    : 'The UPI routing bank is unverified. Check the case for payment evidence.';
}
