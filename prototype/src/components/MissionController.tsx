import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import { currentRevision, publish, type CaseRecord } from '../lib/case';
import { CaseConflict, publishCase, runMissionCommand } from '../lib/caseStore';
import { emptyLedger, type MissionCommand, type MissionLedger, type MissionStep } from '../lib/mission';
import { applyCommand, commandFor, containsCredential, missionSteps, planNext } from '../lib/missionCommands';
import { missionProjection } from '../lib/missionProjection';
import { parseMissionTurn } from '../lib/missionSpeech';
import type { ActionProposal } from '../lib/actionProposals';
import type { Fields, Report, Source } from '../lib/report';
import { inspectTrail, publicInputs, reportLeads } from '../lib/trail';
import { runTrail } from '../lib/trailRun';
import { rememberBranchHints } from '../lib/bankEmail';
import { chatDebitDraft, reviewPaymentStory, singleDebitDraft, supportedNoteFields } from '../lib/singleDebit';
import { useCommsFeed } from './useCommsFeed';
import { buildPacket } from '../lib/filings';
import { missionSnapshot } from '../lib/missionLedger';
import { agentNames, lastCommunication, setAgentLink, type CaseAgent } from '../lib/caseAgents';
import type { SessionResult } from '../lib/sessionLog';

interface HostProps {
  report: Report;
  record: CaseRecord | null;
  pinned?: number;
  onOpen: () => void;
  onSaved: (record: CaseRecord) => void;
  onSessionResult?: (result: SessionResult) => void;
}

function useController({ report, record, pinned, onOpen, onSaved, onSessionResult }: HostProps) {
  const [preview, setPreview] = useState<CaseRecord | null>(null);
  const [intake, setIntake] = useState(false);
  const [draft, setDraft] = useState<{ baseRev: number | null; ledger: MissionLedger } | null>(null);
  const [stepId, setStepId] = useState<string>();
  const [pending, setPending] = useState<{ command: MissionCommand; message: string }>();
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);
  const [view, setPanelView] = useState<'evidence' | 'plan' | 'packet' | 'comms' | 'trail'>('plan');
  const [commsProvider, setCommsProvider] = useState<'outbox' | 'ivr'>('outbox');
  const [reviewingComms, setReviewingComms] = useState<'email' | 'phone'>();
  const [focusRequest, setFocusRequest] = useState<{ agent: CaseAgent }>();
  const restored = useRef(false);
  useEffect(() => {
    if (restored.current || !record || pinned !== undefined || typeof location === 'undefined') return;
    restored.current = true;
    const agent = new URLSearchParams(location.search).get('agent');
    if (agent && Object.prototype.hasOwnProperty.call(agentNames, agent)) openAgent(agent as CaseAgent);
  }, [record?.id, pinned]);
  useEffect(() => {
    if (focusRequest && typeof document !== 'undefined') {
      const id = focusRequest.agent === 'email' || focusRequest.agent === 'phone' ? 'communications' : focusRequest.agent;
      document.getElementById('agent-heading-' + id)?.focus();
    }
  }, [focusRequest]);
  const [wantAgent, setWantAgent] = useState<CaseAgent>();
  const live = useRef(true);
  const running = useRef(false);
  const priorNotes = useRef<Fields>({});
  const generation = useRef(0);
  const c = record ?? preview;
  const rev = c ? currentRevision(c) : null;
  const enabled = !!rev?.ledger && pinned === undefined;
  const steps = c ? missionSteps(c) : [];
  const selected = steps.find(s => s.id === stepId);
  const next = c ? planNext(c) : null;
  const activeStep = selected ?? next?.step;
  const anchor = activeStep ? activeStep.id + ':' + (activeStep.sequence ?? 0) : '';
  const sessionOnly = !!preview && !record && !intake;
  const comms = useCommsFeed(record?.id, pinned === undefined && (view === 'comms' || !!record?.communications?.length));
  const version = c?.currentRev ?? null;
  const stamp = useRef({ version, anchor, pending });
  stamp.current = { version, anchor, pending };
  useEffect(() => {
    live.current = true;
    return () => { live.current = false; generation.current++; };
  }, []);
  useEffect(() => {
    generation.current++;
    setPending(undefined);
  }, [version, pinned, stepId, anchor]);

  function cancel() {
    generation.current++;
    setPending(undefined);
  }
  function setView(next: typeof view) {
    if (next === 'plan' || next === 'evidence') setAgentLink();
    setPanelView(next);
  }
  function choose(step: MissionStep | undefined) {
    cancel();
    setAgentLink();
    setStepId(step?.id);
    setView('packet');
    setMessage('');
  }
  function edit(ledger: MissionLedger) {
    cancel();
    setDraft(d => ({ baseRev: d ? d.baseRev : version, ledger }));
  }
  const lookup = publicInputs(rev?.fields ?? report.fields, rev?.trail?.leads ?? reportLeads(report), draft?.ledger ?? rev?.ledger);
  async function confirmLedger(approved?: typeof lookup) {
    if (running.current || pinned !== undefined) return;
    const ledger = draft?.ledger ?? rev?.ledger ?? emptyLedger();
    if ([...ledger.narrative, ledger.alertReceivedAt ?? ''].some(containsCredential)) {
      setMessage('Remove the secret code from your description or alert time before saving.');
      return;
    }
    const base = draft ? draft.baseRev : version;
    if (base !== version) {
      setMessage('This case changed while you were editing. Reopen the saved evidence to review it.');
      return;
    }
    running.current = true;
    setBusy(true);
    cancel();
    try {
      const leads = ledger.singleDebit ? (!record ? rev?.trail?.leads : undefined) : reportLeads(report);
      const { record: saved } = await publishCase(report.id, rev?.fields ?? report.fields, sessionOnly || intake ? null : base, new Date(), ledger, leads, report);
      if (!live.current) return;
      setPreview(null);
      setIntake(false);
      onSaved(saved);
      onSessionResult?.('Evidence saved');
      if (approved) void runTrail(saved.id, saved.currentRev, approved, s => { if (live.current) setMessage(s); });
      setMessage('Version ' + saved.currentRev + ' saved on this device.');
    } catch (e) {
      if (!live.current) return;
      if (e instanceof CaseConflict) {
        setIntake(false);
        setPreview(null);
        onSaved(e.record);
        setMessage('A newer version was saved. Reopen the saved evidence before confirming.');
        return;
      }
      // Never downgrade a previously durable case to an unchecked writable copy.
      if (record) { setMessage('Could not verify the saved case. Your edits are still here. Retry saving.'); return; }
      setPreview(publish(preview, report.id, rev?.fields ?? report.fields, new Date(), { baseRev: base, ledger }).record);
      setIntake(false);
      setMessage('This session only. You can review the packet here.');
    } finally {
      running.current = false;
      if (live.current) setBusy(false);
    }
    if (live.current) { setDraft(null); if (view === 'evidence') setView('plan'); }
  }
  async function execute(command: MissionCommand, handoff?: () => void) {
    if (running.current || !c || pinned !== undefined || !live.current) return 'Review the current case first.';
    if (handoff && sessionOnly) return 'This session only. The packet is available to preview.';
    running.current = true;
    setBusy(true);
    let reply = '';
    try {
      if (intake && rev?.ledger) {
        try {
          const saved = await publishCase(report.id, rev.fields, null, new Date(), rev.ledger, rev.trail?.leads, report);
          if (!live.current) return '';
          onSaved(saved.record);
          setIntake(false);
          setPreview(null);
        } catch (err) {
          if (err instanceof CaseConflict) { onSaved(err.record); setPreview(null); }
          setIntake(false);
          const notice = err instanceof CaseConflict ? 'Review the newer saved case.' : 'This session only. Use the urgent contacts or confirm your update again.';
          setMessage(notice);
          return notice;
        }
      }
      const result = sessionOnly ? applyCommand(c, command) : await runMissionCommand(command, handoff && (() => { if (live.current) handoff(); }));
      if (!live.current) return '';
      if (sessionOnly) setPreview(result.record);
      else onSaved(result.record);
      if (!sessionOnly && result.receipt.status === 'applied') {
        if (command.intent === 'record_outcome') onSessionResult?.('Reporting step saved');
        if (command.intent === 'prepare_packet') onSessionResult?.('Reporting packet prepared');
      }
      reply = result.receipt.message;
      if (rev?.ledger?.singleDebit && result.receipt.status === 'applied' && (command.intent === 'record_outcome' || command.intent === 'skip')) {
        setStepId(undefined);
        setView('plan');
        reply += ' ' + planNext(result.record).reason;
      }
    } catch {
      reply = 'Could not verify the saved case or open the handoff. Review the packet on this device.';
    } finally {
      running.current = false;
      if (live.current) setBusy(false);
    }
    if (live.current) setMessage(reply);
    return reply;
  }
  function propose(command: MissionCommand, text: string) {
    generation.current++;
    setPending({ command, message: text });
    setMessage(text);
  }
  function confirm() {
    const op = pending?.command;
    cancel();
    return op ? execute(op) : Promise.resolve('Choose a change to review first.');
  }
  // Capture when listening starts. Later recognition cannot confirm a different read-back.
  function capture() {
    const epoch = generation.current, origin = stamp.current;
    return () => live.current && epoch === generation.current && origin.version === stamp.current.version
      && origin.anchor === stamp.current.anchor && origin.pending === stamp.current.pending;
  }
  function hear(text: string, source: Source = 'voice'): Promise<string> | null {
    const canReview = pinned === undefined && live.current && !containsCredential(text);
    if (canReview) {
      const payments = reviewPaymentStory(report, text, source, draft?.ledger ?? rev?.ledger);
      if (payments) {
        edit(payments);
        setView('evidence');
        const message = payments.issues.length ? payments.issues.join(' ')
          : payments.singleDebit ? 'Review the corrected amount for this payment and confirm your case details.'
          : 'Review each payment separately. Mark the debits you dispute, exclude any earlier amount you corrected, and confirm the details.';
        setMessage(message);
        onOpen();
        return Promise.resolve(message);
      }
    }
    if (!c && canReview) {
      const initial = singleDebitDraft({ ...report, fields: { ...priorNotes.current, ...report.fields } }, text, source);
      if (!initial) return null;
      const draft = publish(null, report.id, initial.fields, new Date(), { baseRev: null, ledger: initial.ledger,
        trailLeads: reportLeads({ ...report, turns: [...report.turns, text] }) }).record;
      setPreview(draft);
      setIntake(true);
      setView('plan');
      onOpen();
      return Promise.resolve(planNext(draft).reason);
    }
    if (canReview && rev && /where (?:did|has) (?:my |the )?money (?:go|gone)|trace (?:my |the )?(?:payment|money)|receiving bank|पैस[ेा] कहाँ/i.test(text)) {
      const hindi = report.lang === 'hi-IN' || /[\u0900-\u097f]/.test(text);
      const trail = rev.trail ?? inspectTrail(rev.fields, {}, undefined, rev.ledger);
      const reply = [trail.routing, trail.beneficiary, ...(trail.payments ?? [])]
        .map(f => hindi ? f?.hi ?? f?.text : f?.text).filter(Boolean).join(' ');
      openAgent('trail');
      setMessage(reply);
      return Promise.resolve(reply);
    }
    if (!c || !rev || !live.current || pinned !== undefined) return null;
    if (stamp.current.version !== version || stamp.current.anchor !== anchor || stamp.current.pending !== pending) {
      return Promise.resolve('The review changed. Repeat that request against the current case.');
    }
    const phone = /\b(?:call (?:my|the) bank for me|are you (?:still )?on hold)\b|^(?:please )?call (?:my|the) bank[.!? ]*$/i.test(text);
    if (canReview && (phone || /\b(?:email (?:my|the|this) (?:bank|letter|dispute)|communications|did (?:my |the )?bank reply|check (?:my |the )?(?:bank )?repl(?:y|ies))\b/i.test(text))) {
      const kind = phone ? 'phone' : 'email';
      openAgent(kind);
      const last = lastCommunication(c, kind);
      const message = last ? (last.provider === 'outbox' || last.provider === 'ivr' ? 'Simulation. ' : last.selfOnly ? 'Your own contact. ' : '') + last.bank + '. ' + last.message
        : phone ? 'Review the call destination before confirming.' : 'Review the recipient and exact bank letter before confirming.';
      setMessage(message);
      return Promise.resolve(message);
    }
    const turn = parseMissionTurn(c, text, rev.ledger?.transactions ?? [], selected);
    if (!enabled && turn?.preview?.kind !== 'portal_autopilot') return null;
    if (turn?.confirm && pending) return confirm();
    cancel();
    if (!turn) return null;
    if (turn.command?.intent === 'next_field' || turn.command?.intent === 'previous_field') return execute(turn.command);
    if (turn.command) propose(turn.command, turn.message);
    if (turn.preview?.kind === 'portal_autopilot') openAgent('portal');
    else if (turn.preview) { choose(turn.preview); onOpen(); }
    const reply = turn.message || 'Choose a change to review first.';
    setMessage(reply);
    return Promise.resolve(reply);
  }
  // Chat path: save the person's confirmed facts as a case, then open the real agent review once it is saved.
  useEffect(() => {
    if (wantAgent && record && !sessionOnly && pinned === undefined) { setWantAgent(undefined); openAgent(wantAgent); }
  }, [wantAgent, record?.id, sessionOnly, pinned]);
  async function startAgent(agent: CaseAgent, words: string[], source: Source = 'typed'): Promise<string> {
    if (running.current || pinned !== undefined) return 'Review the current case first.';
    rememberBranchHints(words);
    if (c) { openAgent(agent); return ''; }
    const initial = chatDebitDraft({ ...report, fields: { ...priorNotes.current, ...report.fields } }, words, source);
    if (!initial) return 'I need the amount and your bank first.';
    running.current = true;
    setBusy(true);
    try {
      const { record: saved } = await publishCase(report.id, initial.fields, null, new Date(), initial.ledger,
        reportLeads({ ...report, turns: [...report.turns, ...words] }), report);
      if (!live.current) return '';
      onSaved(saved);
      setWantAgent(agent);
      return '';
    } catch (e) {
      if (e instanceof CaseConflict) onSaved(e.record);
      return 'Could not save the case. Please try again.';
    } finally {
      running.current = false;
      if (live.current) setBusy(false);
    }
  }
  function openAgent(agent: CaseAgent) {
    if (!c || pinned !== undefined || sessionOnly) return;
    cancel();
    setMessage('');
    if (agent === 'trail') setView('trail');
    else if (agent === 'portal') choose(steps.find(s => s.kind === 'portal_autopilot'));
    else {
      if (rev?.ledger?.singleDebit && selected?.recipient.channel !== 'bank') {
        setStepId(steps.find(s => s.recipient.channel === 'bank')?.id);
      }
      setCommsProvider(agent === 'phone' ? 'ivr' : 'outbox');
      setView('comms');
    }
    if (record) setAgentLink(agent, record.id);
    onOpen();
    setFocusRequest({ agent });
  }
  const activeAgent: CaseAgent | undefined = view === 'trail' ? 'trail'
    : view === 'comms' ? (commsProvider === 'ivr' ? 'phone' : 'email')
    : view === 'packet' && selected?.kind === 'portal_autopilot' ? 'portal' : undefined;
  function openOffer(p: ActionProposal) {
    if (!enabled || !c) return;
    if (p.intent === 'communications') return openAgent('email');
    if (p.intent === 'money_trail') return openAgent('trail');
    if (p.intent === 'portal_autopilot') return openAgent('portal');
    cancel();
    onOpen();
    const channel = p.kind === 'call_1930' ? 'call1930' : p.kind === 'portal_complaint' ? 'portal'
      : p.kind === 'block_steps' && rev?.ledger?.singleDebit ? 'block'
      : p.kind === 'block_steps' || p.kind === 'bank_dispute' ? 'bank' : undefined;
    const matches = channel ? steps.filter(s => s.recipient.channel === channel) : [];
    if (matches.length === 1) choose(matches[0]);
    else if (p.intent === 'prepare_packet' || p.intent === 'record_outcome') choose(selected ?? next?.step);
    else setView(p.intent === 'review_row' || p.kind === 'fill_report' ? 'evidence' : 'plan');
  }
  function prepare(step: MissionStep) {
    if (!c || pinned !== undefined) return;
    choose(step);
    void execute(commandFor(c, 'prepare_packet', step));
  }
  return { record: c, enabled, intake, sessionOnly, version, draft, edit, confirmLedger, lookup, steps, selected, next, view, setView, comms,
    rememberNotes(notes: string[], words: string[], source: Source) {
      if (!c && notes.length && live.current) Object.assign(priorNotes.current, supportedNoteFields(notes, words, report, source));
    },
    pending, message, setMessage, busy, startAgent, choose, prepare, propose, confirm, execute, capture, cancel, hear, openOffer, openAgent, activeAgent, commsProvider,
    reviewingComms, setReviewingComms,
    resetDraft: () => { setDraft(null); setMessage('Saved evidence reopened.'); },
    projection: enabled && c ? missionProjection(c) : undefined };
}

const Context = createContext<ReturnType<typeof useController> | null>(null);
export const useMission = () => useContext(Context);
export function MissionController({ children, ...props }: HostProps & { children: ReactNode }) {
  const controller = useController(props);
  const call = props.pinned === undefined && props.record?.communications?.find(s => s.kind === 'phone' && ['bridging','bridged'].includes(s.state));
  const snapshot = call && props.record && missionSnapshot(props.record, call.rev);
  return <Context.Provider value={controller}>
    {call && snapshot && <aside className="panel mx-auto max-w-[560px] p-4" aria-label="Call handover">
      <strong>{call.provider === 'ivr' ? 'Simulated call' : 'Bank call'} · {call.bank}</strong>
      <p role="status">{call.message}</p>
      <details open><summary>Case summary · version {call.rev}</summary><p className="whitespace-pre-wrap break-words">
        {buildPacket(snapshot, { channel: 'bank', bank: call.bank }, props.report.lang === 'hi-IN' ? 'hi' : 'en').draft}
      </p></details>
    </aside>}
    {children}
  </Context.Provider>;
}
