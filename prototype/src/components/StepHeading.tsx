import { useLayoutEffect, useRef, type ReactNode } from 'react';

/** Bring the new instruction back into view after choosing a step further down the page. */
export function StepHeading({ step, children }: { step: string; children: ReactNode }) {
  const heading = useRef<HTMLElement>(null);
  const previous = useRef(step);
  useLayoutEffect(() => {
    if (previous.current !== step) heading.current?.scrollIntoView({ block: 'start' });
    previous.current = step;
  }, [step]);
  return <header key={step} ref={heading} className="step-heading fade-in">{children}</header>;
}
