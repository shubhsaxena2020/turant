import { currentRevision, publish, withEvent } from './case';
import { changeCase } from './caseStore';
import { publicInputs, type PublicChecks } from './trail';
import sources from '../../shared/trail-sources.json';

// Reject partial or mismatched streams before appending a revision. Only the requested
// identifiers, named publishers and recognised registry endpoints may appear in a finding.
function checkedResult(result: PublicChecks, input: ReturnType<typeof publicInputs>) {
  const keys = Object.keys(input);
  const date = /^\d{4}-\d{2}-\d{2}$/;
  if (!result || !date.test(result.checked) || !Array.isArray(result.mentions) || result.mentions.length !== keys.length
    || new Set(result.mentions.map(m => m.kind)).size !== keys.length) throw new Error('Incomplete checks');
  for (const m of result.mentions) {
    if (!keys.includes(m.kind) || !['unavailable', 'checked'].includes(m.status) || !Array.isArray(m.sources) || m.sources.length > 5
      || m.sources.some(s => !Object.values(sources.publishers).includes(s.publisher) || !/^[a-f\d]{12}$/.test(s.id) || typeof s.kyc !== 'boolean'))
      throw new Error('Invalid mention');
  }
  const r = result.rdap;
  if (!!input.domain !== !!r) throw new Error('Missing registry check');
  if (r && input.domain) {
    if (!['found', 'unknown', 'unsupported'].includes(r.status)) throw new Error('Unknown registry status');
    if (r.source) {
      const base = sources.registries[input.domain.split('.').pop() as keyof typeof sources.registries];
      const name = r.source.slice((base + 'domain/').length);
      if (!base || r.source !== base + 'domain/' + name || !(input.domain === name || input.domain.endsWith('.' + name))
        || (r.domain && r.domain !== name)) throw new Error('Invalid registry source');
    }
    if (r.status === 'found' && (!r.source || !r.domain || !date.test(r.date ?? '') || !Number.isSafeInteger(r.age) || r.age! < 0))
      throw new Error('Invalid registration');
  }
  return result;
}

export async function runTrail(id: string, rev: number, preview: ReturnType<typeof publicInputs>, onStep: (s: string) => void) {
  const run = globalThis.crypto?.randomUUID?.() ?? Date.now().toString(36) + '-' + Math.random().toString(36).slice(2);
  let claimed = false;
  try {
    await changeCase(id, c => {
      const r = currentRevision(c);
      if (r.rev !== rev || (c.trailRun && Date.now() - c.trailRun.started < 40000)
        || JSON.stringify(publicInputs(r.fields, r.trail?.leads ?? {}, r.ledger)) !== JSON.stringify(preview))
        throw new Error('Review current case');
      return withEvent({ ...c, trailRun: { id: run, rev, started: Date.now(), stage: 'Starting public checks.' } }, 'step', 'Money trail: permission given for the displayed public lookups.');
    });
    claimed = true;
    const response = await fetch('/api/agent', { method: 'POST', credentials: 'same-origin', redirect: 'error',
      headers: { 'content-type': 'application/json' }, signal: AbortSignal.timeout(32000),
      body: JSON.stringify({ action: 'trail', confirmPublicLookup: true, ...preview }) });
    if (!response.ok || !response.body) throw new Error('Unavailable');
    const reader = response.body.getReader(), decoder = new TextDecoder();
    let buffer = '', bytes = 0;
    for (;;) {
      const { value, done } = await reader.read();
      if (done) throw new Error('Incomplete');
      bytes += value.length;
      if (bytes > 16000) { await reader.cancel(); throw new Error('Invalid response'); }
      buffer += decoder.decode(value, { stream: true });
      const lines = buffer.split('\n');
      buffer = lines.pop()!;
      for (const line of lines) {
        const event = JSON.parse(line);
        if (event.step === 'done') {
          const result = checkedResult(event.result, preview);
          await changeCase(id, c => {
            if (c.currentRev !== rev || c.trailRun?.id !== run) throw new Error('Stale result');
            const saved = publish(c, id, currentRevision(c).fields, new Date(), { baseRev: rev, trailChecks: result });
            return { ...(saved.created ? saved.record : withEvent(c, 'step', 'Money trail: public checks repeated with the same findings.')), trailRun: undefined, trailFailedRev: undefined };
          });
          return;
        }
        const label = event.step === 'registration' ? 'Checking the domain registry.' : event.step === 'mentions' ? 'Checking public reports.' : '';
        if (!label) throw new Error('Unexpected step');
        onStep(label);
        await changeCase(id, c => {
          if (c.currentRev !== rev || c.trailRun?.id !== run) throw new Error('Stale run');
          return withEvent({ ...c, trailRun: { ...c.trailRun, stage: label } }, 'step', 'Money trail: ' + label);
        });
      }
    }
  } catch {
    if (claimed) await changeCase(id, c => c.trailRun?.id === run
      ? withEvent({ ...c, trailRun: undefined, trailFailedRev: rev }, 'step', 'Money trail: public lookup interrupted; retry available.') : c).catch(() => {});
    onStep(claimed ? 'Could not save the public checks. Review the current case before retrying.'
      : 'The case changed or another lookup is running. Reopen the current version.');
  }
}
