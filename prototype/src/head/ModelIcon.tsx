import { useEffect, useRef } from 'react';

const symbols = { coin:'₹', bank:'▥', clock:'◷', document:'▤', phone:'☎', shield:'✓' };
export type ModelName = keyof typeof symbols;
export const visibleModels = new Map<HTMLElement,ModelName>();
export function ModelIcon({name}: {name:ModelName}) {
  const ref=useRef<HTMLSpanElement>(null);
  useEffect(() => {
    const el=ref.current!;
    const observer=new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting) visibleModels.set(el,name);
      else visibleModels.delete(el);
    });
    observer.observe(el);
    return () => {observer.disconnect(); visibleModels.delete(el);};
  },[name]);
  return <span ref={ref} className="model-icon" data-model={name} aria-hidden
    style={{backgroundImage:'var(--model-'+name+',none)'}}>{symbols[name]}</span>;
}
