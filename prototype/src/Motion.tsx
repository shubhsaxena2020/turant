import { useEffect, useRef } from 'react';
import Lenis from 'lenis';

// One pointer listener serves controls mounted by any route or report step.
export function Motion() {
  const ring = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const fine = matchMedia('(pointer: fine)');
    const reduced = matchMedia('(prefers-reduced-motion: reduce)');
    const el = ring.current!;
    let current: HTMLElement | null = null;
    let scroll: Lenis | undefined;
    let resizeFrame = 0;
    const scrollSync = () => {
      const enabled = !reduced.matches && document.documentElement.scrollHeight > innerHeight + 120;
      if (enabled && !scroll)
        scroll = new Lenis({
          autoRaf: true,
          autoResize: false,
          anchors: true,
          allowNestedScroll: true,
          prevent: (node) => !!node.closest('[role="dialog"], input, textarea, select'),
        });
      if (enabled) scroll?.resize();
      if (!enabled) {
        scroll?.destroy();
        scroll = undefined;
      }
    };
    const reset = () => {
      if (current) {
        for (const key of ['--mx', '--my', '--rx', '--ry']) current.style.removeProperty(key);
        current = null;
      }
    };
    const leave = () => {
      el.hidden = true;
      reset();
    };
    const move = (e: PointerEvent) => {
      if (!fine.matches || reduced.matches || e.pointerType === 'touch') return leave();
      const target = (e.target as Element).closest<HTMLElement>(
        'button,a,summary,input,textarea,select,[data-tilt]',
      );
      el.hidden = false;
      el.style.transform = 'translate3d(' + e.clientX + 'px,' + e.clientY + 'px,0)';
      el.dataset.over = String(!!target);
      if (target !== current) {
        reset();
        current = target;
      }
      if (!target || !target.matches('.action,.btn-main,.case-row,[data-tilt]')) return;
      const b = target.getBoundingClientRect();
      const x = (e.clientX - b.left) / b.width - 0.5,
        y = (e.clientY - b.top) / b.height - 0.5;
      target.style.setProperty('--mx', x * 7 + 'px');
      target.style.setProperty('--my', y * 6 + 'px');
      target.style.setProperty('--rx', -y * 7 + 'deg');
      target.style.setProperty('--ry', x * 8 + 'deg');
    };
    const parallax = () => {
      document.documentElement.style.setProperty(
        '--drift',
        reduced.matches ? '0px' : Math.min(scrollY * 0.08, 36) + 'px',
      );
    };
    const resize = new ResizeObserver(() => {
      cancelAnimationFrame(resizeFrame);
      resizeFrame = requestAnimationFrame(scrollSync);
    });
    resize.observe(document.body);
    reduced.addEventListener('change', scrollSync);
    document.addEventListener('pointermove', move, { passive: true });
    document.addEventListener('pointerleave', leave);
    window.addEventListener('scroll', parallax, { passive: true });
    return () => {
      reset();
      cancelAnimationFrame(resizeFrame);
      resize.disconnect();
      scroll?.destroy();
      reduced.removeEventListener('change', scrollSync);
      document.removeEventListener('pointermove', move);
      document.removeEventListener('pointerleave', leave);
      window.removeEventListener('scroll', parallax);
    };
  }, []);
  return <div className="cursor-ring" aria-hidden hidden ref={ring} />;
}
