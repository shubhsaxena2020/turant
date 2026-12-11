import { useEffect, useRef } from 'react';
import { gsap } from 'gsap';
import { formatMoney } from '../lib/format';

export function Amount({ value, currency }: { value: number; currency?: string }) {
  const ref = useRef<HTMLSpanElement>(null);
  const final = formatMoney(value, currency);
  useEffect(() => {
    const el = ref.current!;
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const counter = { value: 0 };
    const tween = gsap.to(counter, {
      value,
      duration: 0.55,
      ease: 'power2.out',
      onUpdate: () => {
        el.textContent = formatMoney(Math.round(counter.value), currency);
      },
      onComplete: () => {
        el.textContent = final;
      },
    });
    return () => {
      tween.kill();
    };
  }, [value, currency, final]);
  return (
    <>
      <span aria-hidden ref={ref}>
        {final}
      </span>
      <span className="sr-only">{final}</span>
    </>
  );
}
