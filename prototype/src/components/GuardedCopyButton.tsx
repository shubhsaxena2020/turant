import { useState } from 'react';
import { CheckIcon, CopyIcon } from './icons';
import { cue } from '../lib/cues';
import { guardedCopy, type GuardedCopy } from '../lib/caseStore';
import { displayValue } from '../lib/outputs';
import { FIELD_LABEL } from '../lib/case';
import type { LangCode } from '../lib/extract';

/**
 * Copy that first asks the saved case whether this version is still current. An old version refuses in place and says
 * which version replaced it; "Copied" appears only after the clipboard write really succeeded.
 */
export function GuardedCopyButton(props: {
  caseId: string;
  rev: number | undefined;
  text: string;
  label: string;
  doneLabel: string;
  variant: 'main' | 'link';
  lang: LangCode;
  testId?: string;
  onOpenCurrent?: () => void;
}) {
  const [res, setRes] = useState<GuardedCopy | null>(null);
  const [busy, setBusy] = useState(false);
  const onClick = async () => {
    if (busy) return;
    setBusy(true);
    try {
      const r = await guardedCopy(props.caseId, props.rev, props.text);
      setRes(r);
      if (r.status === 'copied') cue('captured');
    } finally {
      setBusy(false);
    }
  };
  const done = res?.status === 'copied';
  const button =
    props.variant === 'main' ? (
      <button className={`btn-main ${done ? 'is-done' : ''}`} onClick={onClick} data-testid={props.testId} aria-busy={busy}>
        {done ? <CheckIcon className="w-6 h-6" /> : <CopyIcon className="w-6 h-6" />}
        {done ? props.doneLabel : props.label}
      </button>
    ) : (
      <button className={`link ${done ? '!text-ok' : ''}`} onClick={onClick} data-testid={props.testId} aria-busy={busy}>
        {done ? <CheckIcon className="w-5 h-5" /> : <CopyIcon className="w-5 h-5" />}
        {done ? props.doneLabel : props.label}
      </button>
    );
  return (
    <div className="w-full">
      {res && res.status !== 'copied' ? <CopyProblem res={res} lang={props.lang} onOpenCurrent={props.onOpenCurrent} /> : null}
      {button}
    </div>
  );
}

function CopyProblem(props: { res: Exclude<GuardedCopy, { status: 'copied' }>; lang: LangCode; onOpenCurrent?: () => void }) {
  const { res } = props;
  if (res.status === 'refused') {
    const changed = res.current.changed
      .map((k) => `${FIELD_LABEL[k] ?? k} is now ${displayValue(k, res.current.fields, props.lang) ?? 'removed'}`)
      .join('; ');
    return (
      <div className="mb-3 rounded-[16px] border-2 border-stop bg-paper px-4 py-3 text-left" role="alert" data-testid="copy-refused">
        <p className="text-lg font-bold text-stop">Not copied. This is an old version.</p>
        <p className="mt-1 text-base text-ink">
          You are looking at version {res.viewed}. Version {res.current.rev} replaced it{changed ? `: ${changed}` : ''}.
        </p>
        {props.onOpenCurrent ? (
          <button className="link !mt-1" onClick={props.onOpenCurrent} data-testid="open-current">
            Open version {res.current.rev}
          </button>
        ) : null}
      </div>
    );
  }
  return (
    <p className="mb-3 notice font-semibold" role="alert" data-testid="copy-failed">
      {res.status === 'storage_unavailable'
        ? 'Not copied. Turant could not check the saved case on this browser, so it will not copy a draft that might be old.'
        : 'Not copied. The browser did not allow copying. Select the text and copy it by hand.'}
    </p>
  );
}
