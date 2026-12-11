// The case after the report: three reporting steps, what the person told us about each, and who acts next.
// Everything here is self-reported and stays on this device; Turant contacts no one.
import { useState } from 'react';
import { nextAction, STEP_LABEL, stepOpen, stepStatusText, type CaseRecord, type CaseStep } from '../lib/case';
import { formatDateTime } from '../lib/format';
import type { LangCode } from '../lib/extract';
import { CheckIcon } from './icons';

export function CasePanel(props: {
  record: CaseRecord;
  lang: LangCode;
  onCall: (ref: string) => Promise<void>;
  onMark: (key: 'bank' | 'portal', done: boolean) => Promise<void>;
}) {
  const { record } = props;
  const next = nextAction(record);
  return (
    <section className="px-5 mt-12" data-testid="case-panel">
      <h2 className="text-title font-display">Your case</h2>
      <p className="mt-1 text-label text-muted">What you tell Turant about each step. Saved on this device only.</p>

      <div className="mt-4 rounded-[16px] bg-ok-field px-4 py-3" data-testid="next-action">
        <p className="text-label font-semibold text-ok">Next, by you</p>
        <p className="text-lg text-ink">{next ?? 'Every step has an answer from you. Keep this case for any follow-up.'}</p>
      </div>

      {record.followUp ? (
        <p className="mt-3 notice font-semibold" data-testid="follow-up">
          {record.followUp}
        </p>
      ) : null}

      <ol className="rows mt-4">
        {record.steps.map((s) => (
          <li key={s.key} className="py-4" data-testid={`step-${s.key}`}>
            <StepRow step={s} {...props} />
          </li>
        ))}
      </ol>

      <details className="mt-4">
        <summary className="cursor-pointer text-label font-semibold text-muted">Case history ({record.events.length})</summary>
        <ol className="mt-2" data-testid="case-history">
          {[...record.events].reverse().map((e, i) => (
            <li key={i} className="py-1.5 text-base text-ink">
              <span className="text-label text-muted tabular-nums">{formatDateTime(e.at, props.lang)}</span>
              <br />
              {e.text}
            </li>
          ))}
        </ol>
      </details>
    </section>
  );
}

function StepRow(props: { step: CaseStep; record: CaseRecord; onCall: (ref: string) => Promise<void>; onMark: (key: 'bank' | 'portal', done: boolean) => Promise<void> }) {
  const { step } = props;
  const open = stepOpen(step);
  const [ref, setRef] = useState('');
  const [busy, setBusy] = useState(false);
  const run = async (fn: () => Promise<void>) => {
    setBusy(true);
    try {
      await fn();
    } finally {
      setBusy(false);
    }
  };
  return (
    <div>
      <div className="flex items-start gap-4">
        <span className={`mt-1 grid h-7 w-7 shrink-0 place-items-center rounded-full border-2 ${open ? 'border-muted' : 'border-ok bg-ok text-white'}`} aria-hidden>
          {open ? null : <CheckIcon className="w-4 h-4" />}
        </span>
        <span className="flex-1 min-w-0">
          <span className="block text-lg font-semibold text-ink">{STEP_LABEL[step.key]}</span>
          <span className={`block text-base ${open ? 'text-amber' : 'text-ok'}`} data-testid={`step-status-${step.key}`}>
            {stepStatusText(step)}
            {step.usedRev ? ` · version ${step.usedRev}` : ''}
          </span>
        </span>
      </div>

      {step.key === 'call1930' && open ? (
        <form
          className="mt-3 ml-11"
          onSubmit={(e) => {
            e.preventDefault();
            void run(() => props.onCall(ref)).then(() => setRef(''));
          }}
        >
          <label className="block text-label text-muted" htmlFor="ref1930">
            Reference number they gave you (leave empty if none yet)
          </label>
          <input id="ref1930" className="line-input font-display tabular-nums" value={ref} onChange={(e) => setRef(e.target.value)} placeholder="e.g. 31012601234567" data-testid="ref-input" />
          <button type="submit" className="link" disabled={busy} data-testid="ref-save">
            {ref.trim() ? 'Save this reference' : step.status === 'called_pending' ? 'Still waiting for a reference' : 'I called 1930'}
          </button>
        </form>
      ) : null}

      {step.key !== 'call1930' ? (
        <button
          className="link-quiet ml-11 mt-1"
          disabled={busy}
          onClick={() => void run(() => props.onMark(step.key as 'bank' | 'portal', open))}
          data-testid={`step-toggle-${step.key}`}
        >
          {open ? (step.key === 'bank' ? 'I told my bank' : 'I filed the complaint') : 'Undo'}
        </button>
      ) : null}
    </div>
  );
}
