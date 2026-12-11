import { useState } from 'react';
import { FIELD_ORDER, type LangCode } from '../../lib/extract';
import { spokenFacts } from '../../lib/conversation';
import { sameValue, type Fields, type Report } from '../../lib/report';
import type { ActionProposal } from '../../lib/actionProposals';
import { ActionCard } from './ActionCard';

export interface ActionCardProps {
  report: Report;
  onChange: (report: Report) => void;
  onSave: (report: Report) => Promise<void>;
  baseRev?: number;
}

/** Extract only from original user messages. Never treat a generated note or assistant example as evidence. */
export function proposedFields(quotes: string[], words: string[], lang: LangCode, source: 'voice' | 'typed', now = new Date()): Fields {
  const fields: Fields = {};
  for (const text of words) {
    for (const q of quotes.filter(q => q.trim() && text.includes(q))) {
      const { ext } = spokenFacts(q, lang, now);
      for (const key of FIELD_ORDER) {
        const hit = ext[key];
        if (hit) fields[key] = { ...hit, source };
      }
    }
  }
  return fields;
}

export function useActionCards(props: ActionCardProps, lang: LangCode) {
  const [offers, setOffers] = useState<ActionProposal[]>([]);
  const [fields, setFields] = useState<Fields>({});
  function offer(proposals: ActionProposal[], words: string[], source: 'voice' | 'typed') {
    if (!words.length) return;
    const next = proposals.map(p => p.kind === 'block_steps' && p.bank && !words.some(s => s.includes(p.bank!))
      ? { kind: p.kind } : p);
    const fill = next.find(p => p.kind === 'fill_report');
    if (fill) {
      const extracted = proposedFields(fill.quotes || words.slice(-1), words, lang, source);
      setFields(previous => {
        const pending = { ...previous };
        for (const key of FIELD_ORDER) {
          const hit = extracted[key];
          if (!hit) continue;
          const current = props.report.fields[key];
          if (current && current.currency === hit.currency && sameValue(key, current.value, hit.value)) delete pending[key];
          else pending[key] = hit;
        }
        return pending;
      });
    }
    setOffers(previous => [...previous.filter(p => !next.some(n => n.kind === p.kind)), ...next]);
  }

  const cards = offers.map(p => {
    if (p.kind === 'fill_report' && !Object.keys(fields).length) return null;
    const dismiss = () => {
      setOffers(previous => previous.filter(o => o.kind !== p.kind));
      if (p.kind === 'fill_report') setFields({});
    };
    return <ActionCard key={p.kind} {...props} proposal={p} fields={fields} onDismiss={dismiss} />;
  });
  return { offer, cards };
}
