import { useEffect, useState } from 'react';
import { changeCase } from '../lib/caseStore';
import { applyCommsEvents, commsRequest, reconcileCommsSession, streamComms, type CommsStatus } from '../lib/comms';

export function useCommsFeed(caseId: string | undefined, active: boolean) {
  const [feed, setFeed] = useState<{ caseId: string; status: CommsStatus }>();
  const [error, setError] = useState('');
  useEffect(() => {
    if (!caseId || !active) return;
    const controller = new AbortController();
    let cursor = 0;
    let session = '';
    let retry: ReturnType<typeof setTimeout>;
    async function receive(status: CommsStatus) {
      if (controller.signal.aborted || !caseId) return;
      if (status.events.length || session !== status.session) {
        await changeCase(caseId, c => reconcileCommsSession(applyCommsEvents(c, status.events), status.session));
      }
      if (controller.signal.aborted) return;
      cursor = status.cursor; session = status.session;
      setFeed({ caseId, status }); setError('');
    }
    async function listen() {
      try {
        const first = await commsRequest<CommsStatus>({ action: 'status', caseId, cursor }, controller.signal);
        await receive(first);
        while (!controller.signal.aborted) await streamComms(caseId!, cursor, controller.signal, receive);
      } catch {
        if (controller.signal.aborted) return;
        setError('Activity is offline. Saved updates are available here. Reconnecting…');
        retry = setTimeout(listen, 5000);
      }
    }
    void listen();
    return () => { controller.abort(); clearTimeout(retry); };
  }, [caseId, active]);
  return { status: feed?.caseId === caseId ? feed?.status : undefined, error };
}
