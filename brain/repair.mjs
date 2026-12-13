const prompt = 'Repair clear speech-recognition errors in an Indian cyber-fraud report. Preserve the speaker\'s language, script, negations, amounts, currency words, dates and identifiers. If the speaker explicitly corrects a value, keep the corrected value and its currency or unit. Leave uncertain audio as heard. Use the question only to clarify vocabulary. Reply with JSON {"text": "..."} only.';

import { languageInstruction } from './speechLanguages.mjs';

/** Return the model's JSON content, or null when neither provider answers in time. */
const unfence = (s) => s.trim().replace(/^```(?:json)?\s*([\s\S]*?)\s*```$/i, '$1');

export function routerRepair({ baseUrl, apiKey }) {
  return async ({ question, heard, langs }) => {
    const signal = AbortSignal.timeout(4500);
    const messages = [
      { role: 'system', content: prompt + languageInstruction(langs) },
      { role: 'user', content: `Question asked: ${question || 'none'}\nHeard: ${heard}` },
    ];
    // Both routes at once; the first complete JSON answer wins (one route sometimes returns a cut-off answer).
    const ask = async (model) => {
      const res = await fetch(baseUrl.replace(/(?:\/v1)?\/?$/, '') + '/v1/chat/completions', {
        method: 'POST',
        headers: { authorization: `Bearer ${apiKey}`, 'content-type': 'application/json' },
        body: JSON.stringify({ model, messages, stream: false, temperature: 0, max_tokens: 400 }),
        signal,
      });
      if (res.status !== 200) { await res.body?.cancel(); throw new Error(String(res.status)); }
      const content = (await res.json()).choices?.[0]?.message?.content;
      if (typeof content !== 'string' || typeof JSON.parse(unfence(content))?.text !== 'string') throw new Error('incomplete');
      return content;
    };
    try {
      return await Promise.any(['ocg/claude-haiku-5-5', 'cc/claude-haiku-5-5'].map(ask));
    } catch { /* neither answered completely in time */ }
    return null;
  };
}

export async function repairUtterance(input, repairFn) {
  try {
    const raw = input.heard.trim();
    if (raw.split(/\s+/u).length < 2) return null;
    const content = await repairFn(input);
    const { text } = JSON.parse(content.trim().replace(/^```(?:json)?\s*([\s\S]*?)\s*```$/i, '$1'));
    const repaired = text.trim();
    const normalize = s => s.toLowerCase().replace(/\s+/gu, '');
    if (!repaired || normalize(repaired) === normalize(raw)) return null;
    const ratio = repaired.length / raw.length;
    if (ratio < 0.4 || ratio > 2.5) return null;
    const numbers = new Set(raw.match(/\p{Nd}{6,}/gu));
    if (repaired.match(/\p{Nd}{6,}/gu)?.some(n => !numbers.has(n))) return null;
    return repaired;
  } catch {
    return null;
  }
}
