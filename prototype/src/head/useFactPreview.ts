import { useEffect, useRef, useState } from 'react';
import type { LangCode } from '../lib/extract';
import type { Fields } from '../lib/report';

export function useFactPreview(listening: boolean, live: string, lang: LangCode) {
  const latest = useRef(live);
  latest.current = live;
  const [facts, setFacts] = useState<Fields>({});
  useEffect(() => {
    setFacts({});
    if (!listening || typeof Worker === 'undefined') return;
    const worker = new Worker(new URL('./factPreview.worker.ts', import.meta.url), {type:'module'});
    let sent = '', pending = false;
    // Never queue a backlog. The next interval uses the recognizer's latest revision.
    const timer = window.setInterval(() => {
      if (pending || sent === latest.current) return;
      sent = latest.current;
      pending = true;
      worker.postMessage({text:sent,lang});
    }, 320);
    worker.onmessage = ({data}: MessageEvent<Fields>) => {
      pending = false;
      setFacts(data);
    };
    return () => {
      clearInterval(timer);
      worker.onmessage = null;
      worker.terminate();
    };
  }, [listening, lang]);
  return listening ? facts : {};
}
