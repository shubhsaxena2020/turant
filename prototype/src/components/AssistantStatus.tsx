import { useState } from 'react';
import { brainAvailable } from '../lib/brain';

export function AssistantStatus({ online, onConnect }: { online: boolean; onConnect: () => void }) {
  const [checking, setChecking] = useState(false);
  async function reconnect() {
    setChecking(true);
    try { if (await brainAvailable(true)) onConnect(); }
    finally { setChecking(false); }
  }
  return <aside className="mx-5 mt-2 text-sm text-muted">
    <span role="status" className="inline-block rounded-full border border-current px-2 py-0.5">Assistant {online ? 'online' : 'offline'}</span>
    {!online && <>
      <p className="mt-1">The assistant is offline. You can still complete the guided report.</p>
      <button className="link-quiet" disabled={checking} onClick={() => void reconnect()}>{checking ? 'Checking connection…' : 'Reconnect assistant'}</button>
    </>}
  </aside>;
}
