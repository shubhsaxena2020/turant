const prompt = 'You repair speech-recognition errors in what a cyber-fraud victim in India told a helpline. Fix misheard bank names, amounts, UPI app names, words and dates; when the speaker corrects themselves keep only the final value; keep the speaker\'s language and script; never add facts. Reply with JSON {"text": "..."} only.';

/** Return the model's JSON content, or null when neither provider answers in time. */
export function routerRepair({ baseUrl, apiKey }) {
  return async ({ question, heard }) => {
    const signal = AbortSignal.timeout(3000);
    const messages = [
      { role: 'system', content: prompt },
      { role: 'user', content: `Question asked: ${question || 'none'}\nHeard: ${heard}` },
    ];
    for (const model of ['ocg/claude-haiku-5-5', 'cc/claude-haiku-5-5']) {
      try {
        const res = await fetch(baseUrl.replace(/(?:\/v1)?\/?$/, '') + '/v1/chat/completions', {
          method: 'POST',
          headers: { authorization: `Bearer ${apiKey}`, 'content-type': 'application/json' },
          body: JSON.stringify({ model, messages, stream: false, temperature: 0, max_tokens: 200 }),
          signal,
        });
        if (res.status === 200) {
          const content = (await res.json()).choices?.[0]?.message?.content;
          if (typeof content === 'string' && content.trim()) return content;
        } else await res.body?.cancel();
      } catch { /* Try the fallback with the remaining time. */ }
      if (signal.aborted) break;
    }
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
