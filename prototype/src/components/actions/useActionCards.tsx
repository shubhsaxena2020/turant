import { useEffect, useState } from 'react';
import { FIELD_ORDER, type LangCode } from '../../lib/extract';
import { transcriptFields } from '../../lib/conversation';
import { sameValue, type Fields, type Report } from '../../lib/report';
import type { ActionProposal } from '../../lib/actionProposals';
import { ActionCard } from './ActionCard';
import { useMission } from '../MissionController';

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
      Object.assign(fields, transcriptFields(q, lang, source, now));
    }
  }
  return fields;
}

export function useActionCards(props: ActionCardProps, lang: LangCode) {
  const mission = useMission();
  const [offers, setOffers] = useState<ActionProposal[]>([]);
  const [fields, setFields] = useState<Fields>({});
  function reset() { setOffers([]); setFields({}); }
  useEffect(() => { if (mission?.enabled) reset(); }, [mission?.enabled, mission?.version]);
  function offer(proposals: ActionProposal[], words: string[], source: 'voice' | 'typed') {
    if (!words.length) return;
    if (mission?.enabled) {
      setOffers(proposals);
      return;
    }
    const next = proposals.map(p => p.bank && !words.some(s => s.includes(p.bank!)) ? { ...p, bank: undefined } : p);
    const fill = next.find(p => p.kind === 'fill_report');
    if (fill) {
      const extracted = proposedFields(fill.quotes || words.slice(-1), words, lang, source);
      if (!extracted.bank && fill.bank) extracted.bank = { value: fill.bank, source, confidence: 1 };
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
    const dismiss = () => {
      setOffers(previous => previous.filter(o => o.kind !== p.kind));
      if (p.kind === 'fill_report') setFields({});
    };
    if (mission?.enabled) return <button key={p.kind} className="btn-line my-2" onClick={() => { mission.openOffer(p); dismiss(); }}>
      {p.intent === 'portal_autopilot' ? 'Review portal autopilot' : p.intent === 'review_row' || p.kind === 'fill_report' ? 'Review a payment' : p.intent === 'record_outcome' ? 'Review reporting outcome'
        : p.intent === 'money_trail' ? 'Review where your money went' : p.intent === 'communications' ? 'Review email or phone activity' : p.kind === 'call_1930' ? 'Review 1930 script' : p.kind === 'bank_dispute' ? 'Review bank packet' : p.kind === 'portal_complaint' ? 'Review portal worksheet' : 'Open case for review'}
    </button>;
    if (p.kind === 'mission') return null;
    if (p.kind === 'fill_report' && !Object.keys(fields).length) return null;
    return <ActionCard key={p.kind} {...props} proposal={p} fields={fields} onDismiss={dismiss} />;
  });
  return { offer, cards, reset };
}
