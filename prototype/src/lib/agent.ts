// The agent's side of the report card, shared by the app and the agent eval (harness/agent_eval.mjs).
import { extractFields, type Extraction, type FieldKey } from './extract.ts';

/**
 * The agent's notes ("I lost 5000 rupees from SBI yesterday at 7 pm…") read by the same rules extractor as a typed
 * report: the model restates, the app's own rules decide the field values (amount, time, bank, UTR…).
 */
export function notesToExtraction(notes: string[], now: Date = new Date()): Extraction {
  const out: Extraction = {};
  for (const n of notes) {
    const ext = extractFields(n, { now, lang: 'en-IN' });
    for (const [k, v] of Object.entries(ext) as [FieldKey, NonNullable<Extraction[FieldKey]>][]) if (v && v.confidence >= 0.5) (out as Record<string, unknown>)[k] = v;
  }
  return out;
}
