// The complaint is a document, not a textarea: typeset serif text on a sand band,
// one sticky "copy all" that confirms in place, then the bank message and checklist.
import { useEffect, useMemo, useRef, useState } from 'react';
import type { Report } from '../lib/report';
import { buildBankMessage, buildComplaintText, buildFamilyMessage, buildPortalDescription, buildSpokenSummary, displayValue, whatsappLink } from '../lib/outputs';
import type { StrKey } from '../i18n/strings';
import { CopyProblem, GuardedCopyButton } from '../components/GuardedCopyButton';
import { CasePanel } from '../components/CasePanel';
import { TrailCard } from '../components/TrailCard';
import { missionSnapshot } from '../lib/missionLedger';
import { trailText } from '../lib/trail';
import { CheckIcon, ExternalIcon, SpeakerIcon, WhatsAppIcon } from '../components/icons';
import { currentRevision, FIELD_LABEL, markStep, recordCall, revision, type CaseRecord, type CaseRevision } from '../lib/case';
import { changeCase, handOffIfCurrent, type GuardedCopy } from '../lib/caseStore';
import { Link, urlFor } from '../router';
import { WarmIcon } from '../components/WarmIcon';
import { reactHead } from '../head/activity';
import type { UI } from '../ui';

const CHECKS: StrKey[] = ['check_block', 'check_pin', 'check_otp', 'check_screens', 'check_ack'];

/** Render the plain-text complaint as a typeset document. */
function Typeset({ text }: { text: string }) {
  const lines = text.split('\n');
  return (
    <div className="font-serif text-ink" lang="en">
      {lines.map((line, i) => {
        if (i === 0) return <h3 key={i} className="text-title leading-snug">{line}</h3>;
        if (i === 1) return <p key={i} className="text-label text-muted">{line}</p>;
        if (!line.trim()) return <div key={i} className="h-3" />;
        if (/^\d\.\s+[A-Z'’ ]+(?:\s\([^)]*\))?$/.test(line))
          return (
            <h4 key={i} className="mt-4 mb-1 font-sans text-label font-bold uppercase tracking-wide text-muted">
              {line.replace(/^\d\.\s+/, '')}
            </h4>
          );
        const m = /^([A-Za-z][A-Za-z./ ()-]{1,38}):\s(.+)$/.exec(line);
        if (m)
          return (
            <p key={i} className="py-1 text-base">
              <span className="text-muted">{m[1]}</span>
              <br />
              <strong className="font-semibold">{m[2]}</strong>
            </p>
          );
        return (
          <p key={i} className="text-base leading-[1.8]">
            {line}
          </p>
        );
      })}
    </div>
  );
}

/** The report as it was at a confirmed version. Later versions leave out the raw transcript, which still holds the old words. */
function atRevision(report: Report, rev: CaseRevision | undefined): Report {
  if (!rev) return report;
  return { ...report, fields: rev.fields };
}

export function DocumentScreen(props: {
  ui: UI;
  report: Report;
  onChange: (r: Report) => void;
  onNew: () => void;
  /** The saved case, when the report has been confirmed. */
  record?: CaseRecord | null;
  /** The version this view shows. A pinned view (opened from a link) never refreshes, like a tab left open. */
  viewRev?: number;
  planFirst?: boolean;
  pinned?: boolean;
  onCorrect?: () => void;
  onOpenCurrent?: () => void;
  onCase?: (c: CaseRecord) => void;
}) {
  const { ui } = props;
  const { t } = ui;
  // A record for some other case (a late async result) is never shown or used here.
  const record = props.record && props.record.id === props.report.id ? props.record : null;
  const rev = record ? revision(record, props.viewRev ?? record.currentRev) : undefined;
  const report = useMemo(() => atRevision(props.report, rev), [props.report, rev]);
  const transcript = !rev || rev.rev === 1;
  // Version 2+ omits the voice transcript: it still holds the old facts in the person's own words.
  const [reporter,setReporter]=useState(report.reporter);
  const labels={name:'Name',phone:'Phone',city:'City',state:'State',bank:'Primary bank'};
  const personal=reporter ? (Object.keys(labels) as (keyof typeof labels)[]).filter(k=>reporter[k].trim()).map(k=>labels[k]+': '+reporter[k].trim()).join('\n') : '';
  const incident = useMemo(() => buildComplaintText(report, { includeTranscript: transcript }), [report, transcript]);
  const complaint=incident+(personal?"\n\nCOMPLAINANT DETAILS\n"+personal:"");
  const description = useMemo(() => buildPortalDescription(report), [report]);
  const trailSnapshot = record && rev && missionSnapshot(record, rev.rev);
  // The money trail has its own card below, so show the letter without it. Copy still carries it.
  const bankShown = buildBankMessage(report);
  const bank = [bankShown, trailText(trailSnapshot?.trail)].filter(Boolean).join('\n\n');
  const family = useMemo(() => buildFamilyMessage(report, ui.lang), [report, ui.lang]);
  const checks = props.report.checks ?? CHECKS.map(() => false);
  const caseId = props.report.id;
  const copyRev = rev?.rev;
  const isCurrent = !record || !rev || rev.rev === record.currentRev;

  const [shareRes, setShareRes] = useState<GuardedCopy | null>(null);
  // Each click gets a token; a result that arrives after the draft on screen changed is dropped, not shown on it.
  const shareToken = useRef(0);
  useEffect(() => {
    shareToken.current++;
    setShareRes(null);
  }, [caseId, copyRev, family]);
  // A link cannot re-check the version, so share opens a blank tab on the click (no popup block), checks the saved
  // case, and sends the tab to WhatsApp inside the case lock, or closes it.
  const onShare = async () => {
    const token = ++shareToken.current;
    setShareRes(null);
    const w = window.open('', '_blank');
    const url = whatsappLink(family);
    const r = await handOffIfCurrent(caseId, copyRev, () => {
      if (w) {
        w.opener = null;
        w.location.href = url;
      } else window.open(url, '_blank', 'noopener');
    });
    if (r.status === 'copied') {
      if (token === shareToken.current) {setShareRes(r); reactHead('success');}
      return;
    }
    w?.close();
    if (token === shareToken.current) setShareRes(r);
  };

  const changeViewedStep = async (change: (c: CaseRecord) => CaseRecord) => {
    const saved = await changeCase(caseId, c => {
      if (c.currentRev !== rev?.rev || currentRevision(c).ledger) throw new Error('Review the current reporting steps.');
      return change(c);
    });
    props.onCase?.(saved);
  };
  const onCall = (ref: string) => changeViewedStep(c => recordCall(c, ref));
  const onMark = (key: 'bank' | 'portal', done: boolean) => changeViewedStep(c => markStep(c, key, done));

  const checklist = (
    <section className="px-5 mt-14">
      <h2 className="text-title font-display">{t('checklistTitle')}</h2>
      <div className="rows mt-2">
        {CHECKS.map((k, i) => (
          <button
            key={k}
            role="checkbox"
            aria-checked={checks[i]}
            className="flex w-full items-start gap-4 py-4 text-left"
            onClick={() => props.onChange({ ...props.report, checks: checks.map((c, j) => (j === i ? !c : c)) })}
          >
            <span className={`mt-1 grid h-7 w-7 shrink-0 place-items-center rounded-full border-2 ${checks[i] ? 'border-ok bg-ok text-white' : 'border-muted'}`}>
              {checks[i] ? <CheckIcon className="w-4 h-4" /> : null}
            </span>
            <span className={`text-lg ${checks[i] ? 'text-muted line-through decoration-1' : 'text-ink'}`}>{t(k)}</span>
          </button>
        ))}
      </div>
      {/* Without a saved case (older reports) keep the plain acknowledgement field. */}
      {!record ? (
        <>
          <label className="mt-6 block text-label text-muted" htmlFor="ack">
            {t('ackLabel')}
          </label>
          <input
            id="ack"
            className="line-input font-display tabular-nums"
            value={props.report.ack ?? ''}
            placeholder={t('ackPlaceholder')}
            onChange={(e) => props.onChange({ ...props.report, ack: e.target.value })}
          />
        </>
      ) : null}
    </section>
  );
  const casePanel = record && !props.pinned && !rev?.ledger
    ? <CasePanel record={record} lang={ui.lang} onCall={onCall} onMark={onMark} /> : null;
  if (props.planFirst) return <main className="legacy-plan page-in">
    <header className="warm-cap"><p className="cap-label">Recovery case</p><h1>Your recovery plan</h1>
      <p>{[displayValue('amount', report.fields, ui.lang), displayValue('bank', report.fields, ui.lang)].filter(Boolean).join(' · ')}</p>
    </header>
    {casePanel}
    {checklist}
    <div className="warm-stack"><Link className="action" href={'/cases/' + encodeURIComponent(caseId) + '?view=complaint'}>
      Review complaint draft <WarmIcon name="arrow" /></Link></div>
  </main>;

  return (
    <div className="flex flex-1 flex-col">
      <main className="flex-1 page-in">
        <header className="doc-cap warm-cap">
          <p className="cap-label">Portal guide</p><h1>Complaint preview</h1>
          <p>Check your details for cybercrime.gov.in.</p>
        </header>
        <section className="incident-slip" aria-label="Incident details">
          <h2><i><WarmIcon name="paper" /></i>Incident details</h2>
          <dl className="receipt-fields">
            {(['time', 'bank', 'amount', 'utr'] as const).map(key => {
              const value = displayValue(key, report.fields, ui.lang);
              if (!value) return null;
              return <div key={key} className={key === 'utr' ? 'utr-line' : ''}>
                <dt>{{ time: 'Date and time', bank: 'Bank', amount: 'Reported amount', utr: 'Transaction ID / UTR' }[key]}</dt>
                <dd>{value}</dd>
                {key === 'utr' && <GuardedCopyButton caseId={caseId} rev={copyRev} lang={ui.lang} text={String(report.fields.utr!.value)}
                  label="Copy UTR" doneLabel="Copied" variant="link" onOpenCurrent={props.onOpenCurrent} />}
              </div>;
            })}
          </dl>
        </section>
        <aside className="submit-note"><WarmIcon name="lock" /><div><strong>You submit the complaint</strong>
          <p>Review your draft, then submit it yourself on the official portal.</p>
          <a className="link" href="https://cybercrime.gov.in" target="_blank" rel="noopener noreferrer">
            <ExternalIcon className="w-5 h-5" /> {t('openPortal')}
          </a></div></aside>
        <section className="doc-intro px-5 pt-4">
          <h2 className="text-title font-display">{t('docTitle')}</h2>
          {rev ? (
            <p className={`mt-2 inline-block rounded-full px-3 py-1 text-label font-semibold ${isCurrent && !props.pinned ? 'bg-ok-field text-ok' : 'bg-amber-field text-amber'}`} data-testid="version-badge">
              Version {rev.rev}
              {props.pinned ? ' · opened from a link' : isCurrent ? ' · current' : ''}
              {rev.changed.length ? ` · changed: ${rev.changed.map((k) => FIELD_LABEL[k] ?? k).join(', ')}` : ''}
            </p>
          ) : null}
          <p className="mt-2 text-lg text-ink/70">{t('docSub')}</p>
          <button className="link" onClick={() => void ui.say((l) => buildSpokenSummary(report, l))}>
            <SpeakerIcon className="w-5 h-5" /> {t('hearSummary')}
          </button>
          {props.pinned && <button className="link" onClick={props.onOpenCurrent}>View current case</button>}
          {!props.pinned && props.onCorrect ? (
            <button className="link" onClick={props.onCorrect} data-testid="correct-detail">
              Correct a detail
            </button>
          ) : null}
          {rev && !props.pinned ? (
            <a className="link" href={urlFor(`/report?case=${encodeURIComponent(caseId)}&rev=${rev.rev}`)} target="_blank" rel="noopener" data-testid="open-version-tab">
              <ExternalIcon className="w-5 h-5" /> Open version {rev.rev} in a new tab
            </a>
          ) : null}
        </section>

        {reporter && <fieldset className="reporter form"><legend>Your details in this complaint</legend>
          <p className="hint">Edit or clear any detail before copying.</p>
          {(Object.keys(labels) as (keyof typeof labels)[]).map(k=><label key={k}>{labels[k]}<input value={reporter[k]} maxLength={80} onChange={e=>setReporter({...reporter,[k]:e.target.value})}/></label>)}
        </fieldset>}
        <section className="mt-6 bg-sand px-5 py-7" data-testid="complaint">
          <Typeset text={complaint} />
        </section>
        <p className="px-5 pt-3 flex items-center gap-2 text-label text-ok font-semibold">
          <CheckIcon className="w-5 h-5" /> {t('portalReady')} · {t('portalChars', { n: description.length })}
        </p>

        <nav className="px-5 flex flex-col items-start">
          <GuardedCopyButton caseId={caseId} rev={copyRev} lang={ui.lang} text={description} label={t('copyDesc')} doneLabel={t('copiedAll')} variant="link" testId="copy-desc" onOpenCurrent={props.onOpenCurrent} />
          {shareRes && shareRes.status !== 'copied' ? (
            <CopyProblem res={shareRes} lang={ui.lang} onOpenCurrent={props.onOpenCurrent} verb="shared" />
          ) : null}
          {shareRes?.status === 'copied' && <p role="status">WhatsApp opened</p>}
          <button className="link" onClick={() => void onShare()} data-testid="share-whatsapp">
            <WhatsAppIcon className="w-5 h-5" /> {t('whatsappFamily')}
          </button>
        </nav>

        <section className="px-5 mt-14">
          <h2 className="text-title font-display">{t('bankMsgTitle')}</h2>
          <div className="mt-3 font-serif text-base leading-[1.8] text-ink whitespace-pre-line" lang="en">
            {bankShown}
          </div>
          <GuardedCopyButton caseId={caseId} rev={copyRev} lang={ui.lang} text={bank} label={t('copy')} doneLabel={t('copiedAll')} variant="link" testId="copy-bank" onOpenCurrent={props.onOpenCurrent} />
        </section>

        {trailSnapshot && <TrailCard key={caseId + ':' + trailSnapshot.rev} snapshot={trailSnapshot} editable={!props.pinned}
          run={record?.trailRun} />}
        {casePanel}

        {checklist}

        <section className="px-5 mt-12 mb-4">
          <button className="link" onClick={props.onNew}>
            {t('newReport')}
          </button>
          <p className="text-label text-muted">{t('privacyNote')}</p>
        </section>
      </main>

      <div className="action-zone">
        <GuardedCopyButton caseId={caseId} rev={copyRev} lang={ui.lang} text={complaint} label={t('copyAll')} doneLabel={t('copiedAll')} variant="main" testId="copy-all" onOpenCurrent={props.onOpenCurrent} />
      </div>
    </div>
  );
}
