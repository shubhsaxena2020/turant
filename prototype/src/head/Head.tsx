import { useEffect, useRef, useState } from 'react';
import type { SceneControl } from './scene';

import { headState } from './activity';
export function Head({ path, mode, step }: { path: string; mode: number; step: string }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const scene = useRef<SceneControl>();
  const [ready, setReady] = useState(false);
  const [choice, setChoice] = useState<number | null>(null);
  const [tilt, setTilt] = useState(false);
  const [tiltMessage, setTiltMessage] = useState('');
  const drag = useRef<{ x: number; y: number } | null>(null);
  const dragged = useRef(false);
  useEffect(() => {
    setChoice(null);
  }, [path, mode, step]);
  useEffect(() => {
    const choose = (e: Event) => setChoice((e as CustomEvent<number>).detail);
    window.addEventListener('turant-face', choose);
    return () => window.removeEventListener('turant-face', choose);
  }, []);
  useEffect(() => {
    if (!tilt) return;
    const orient = (e: DeviceOrientationEvent) => {
      scene.current?.look((e.gamma ?? 0) / 30, ((e.beta ?? 45) - 45) / 35);
    };
    window.addEventListener('deviceorientation', orient);
    return () => window.removeEventListener('deviceorientation', orient);
  }, [tilt]);
  async function toggleTilt() {
    if (tilt) {
      setTilt(false);
      return;
    }
    const api = window.DeviceOrientationEvent as typeof DeviceOrientationEvent & {
      requestPermission?: () => Promise<string>;
    };
    try {
      if (api.requestPermission && (await api.requestPermission()) !== 'granted') {
        setTiltMessage('Tilt permission declined');
        return;
      }
      setTilt(true);
      setTiltMessage('');
    } catch {
      setTiltMessage('Tilt unavailable');
    }
  }
  const face = choice ?? mode;
  const latest = useRef({ path, mode });
  latest.current = { path, mode: face };
  useEffect(() => {
    const el = canvas.current!;
    let disposed = false;
    const start = requestAnimationFrame(() =>
      requestAnimationFrame(async () => {
        if (disposed) return;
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
      disposed = true;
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
    scene.current?.pose(path, face);
  }, [path, face, step]);
  return (
    <aside className="art" aria-label="Turant assistant">
      <div className="head-frame">
        <img hidden={ready} src={'/head/mode-' + face + '.webp'} alt="" />
        <canvas aria-hidden ref={canvas} style={{ opacity: ready ? 1 : 0 }} />
        <button
          type="button"
          className="head-hit"
          aria-label="Change Turant’s face"
          onPointerDown={(e) => {
            drag.current = { x: e.clientX, y: e.clientY };
            dragged.current = false;
            e.currentTarget.setPointerCapture(e.pointerId);
          }}
          onPointerMove={(e) => {
            if (drag.current && Math.hypot(e.clientX - drag.current.x, e.clientY - drag.current.y) > 6)
              dragged.current = true;
          }}
          onPointerUp={() => {
            drag.current = null;
          }}
          onPointerCancel={() => {
            drag.current = null;
            dragged.current = true;
          }}
          onClick={(e) => {
            if (!e.detail || !dragged.current) setChoice((face + 1) % 4);
          }}
        />
        {'DeviceOrientationEvent' in window && (
          <button className="tilt-toggle" onClick={toggleTilt} aria-pressed={tilt}>
            {tiltMessage || (tilt ? 'Tilt on' : 'Enable tilt')}
          </button>
        )}
      </div>
    </aside>
  );
}
