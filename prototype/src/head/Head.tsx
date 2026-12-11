import { useEffect, useRef, useState } from 'react';
import type { SceneControl } from './scene';

import { headState } from './activity';
export function Head({ path, mode }: { path: string; mode: number }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const scene = useRef<SceneControl>();
  const [ready, setReady] = useState(false);
  const latest = useRef({ path, mode });
  latest.current = { path, mode };
  useEffect(() => {
    const el = canvas.current!;
    let disposed = false;
    const start = requestAnimationFrame(() =>
      requestAnimationFrame(async () => {
        if (disposed || !navigator.onLine) return;
        try {
          const { mountScene } = await import('./scene');
          if (disposed) return;
          const control = await mountScene(el, headState);
          if (disposed) return control.dispose();
          scene.current = control;
          control.pose(latest.current.path, latest.current.mode);
          setReady(true);
        } catch {
          setReady(false);
        }
      }),
    );
    const lost = () => {
      setReady(false);
      scene.current?.dispose();
      scene.current = undefined;
    };
    el.addEventListener('webglcontextlost', lost);
    return () => {
      disposed = true;
      cancelAnimationFrame(start);
      el.removeEventListener('webglcontextlost', lost);
      scene.current?.dispose();
    };
  }, []);
  useEffect(() => {
    scene.current?.pose(path, mode);
  }, [path, mode]);
  return (
    <aside className="art" aria-hidden="true">
      <div className="head-frame">
        <img hidden={ready} src={'/head/mode-' + mode + '.webp'} alt="" />
        <canvas ref={canvas} style={{ opacity: ready ? 1 : 0 }} />
      </div>
    </aside>
  );
}
