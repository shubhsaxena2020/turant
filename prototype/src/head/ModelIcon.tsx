import { useEffect, useRef } from 'react';

export type ModelName = 'coin' | 'bank' | 'clock' | 'document' | 'phone' | 'shield';
export const visibleModels = new Map<HTMLElement, ModelName>();

export function ModelIcon({ name }: { name: ModelName }) {
  const ref = useRef<HTMLImageElement>(null);
  useEffect(() => {
    const el = ref.current!;
    const observer = new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting) visibleModels.set(el, name);
      else visibleModels.delete(el);
    });
    observer.observe(el);
    return () => {
      observer.disconnect();
      visibleModels.delete(el);
    };
  }, [name]);
  return <img ref={ref} className="model-icon" data-model={name} src={'/head/'+name+'.webp'} loading="lazy" alt="" />;
}
