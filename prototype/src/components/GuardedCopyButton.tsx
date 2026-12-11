import { useEffect, useRef, useState } from 'react';
import { CheckIcon, CopyIcon } from './icons';
import { reactHead } from '../head/activity';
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
  // An outcome belongs to the draft that was clicked: a new version on screen clears "Copied" and any refusal.
  // Each draft on screen gets a token; a result for a draft that has since changed is dropped.
  const token = useRef(0);
  useEffect(() => {
    token.current++;
    setRes(null);
  }, [props.caseId, props.rev, props.text]);
  const onClick = async () => {
    if (busy) return;
    setBusy(true);
    setRes(null);
    const mine = ++token.current;
    try {
      const r = await guardedCopy(props.caseId, props.rev, props.text);
      if (mine !== token.current) return;
      setRes(r);
      reactHead(r.status === 'copied' ? 'success' : 'error');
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

export function CopyProblem(props: { res: Exclude<GuardedCopy, { status: 'copied' }>; lang: LangCode; onOpenCurrent?: () => void; verb?: string }) {
  const { res } = props;
  const verb = props.verb ?? 'copied';
  if (res.status === 'refused') {
    const cur = res.current;
    if (!cur) {
      return (
        <div className="mb-3 rounded-[16px] border-2 border-stop bg-paper px-4 py-3 text-left" role="alert" data-testid="copy-refused">
          <p className="text-lg font-bold text-stop">Not {verb}. This case is no longer saved on this device.</p>
          <p className="mt-1 text-base text-ink">Start a new report to make a fresh draft.</p>
        </div>
      );
    }
    const changed = cur.changed.map((k) => `${FIELD_LABEL[k] ?? k} is now ${displayValue(k, cur.fields, props.lang) ?? 'removed'}`).join('; ');
    return (
      <div className="mb-3 rounded-[16px] border-2 border-stop bg-paper px-4 py-3 text-left" role="alert" data-testid="copy-refused">
        <p className="text-lg font-bold text-stop">Not {verb}. This is an old version.</p>
        <p className="mt-1 text-base text-ink">
          {res.viewed ? `You are looking at version ${res.viewed}. ` : 'This page had not loaded the saved case yet. '}
          Version {cur.rev} {res.viewed ? 'replaced it' : 'is the current one'}
          {changed ? `: ${changed}` : ''}.
        </p>
        {props.onOpenCurrent ? (
          <button className="link !mt-1" onClick={props.onOpenCurrent} data-testid="open-current">
            Open version {cur.rev}
          </button>
        ) : null}
      </div>
    );
  }
  return (
    <p className="mb-3 notice font-semibold" role="alert" data-testid="copy-failed">
      {res.status === 'storage_unavailable'
        ? `Not ${verb}. Turant could not check the saved case on this browser, so it will not use a draft that might be old.`
        : 'Not copied. The browser did not allow copying. Select the text and copy it by hand.'}
    </p>
  );
}
