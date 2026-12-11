import { useSyncExternalStore, type AnchorHTMLAttributes } from 'react';

export function urlFor(path: string) {
  const url = new URL(path, location.origin);
  const query = new URLSearchParams(location.search);
  for (const key of ['speech', 'mode'])
    if (query.has(key) && !url.searchParams.has(key)) url.searchParams.set(key, query.get(key)!);
  return url.pathname + url.search + url.hash;
}
export function navigate(path: string, replace = false) {
  history[replace ? 'replaceState' : 'pushState'](null, '', urlFor(path));
  dispatchEvent(new PopStateEvent('popstate'));
  window.scrollTo(0, 0);
}
function subscribe(change: () => void) {
  window.addEventListener('popstate', change);
  return () => window.removeEventListener('popstate', change);
}
export const useUrl = () => useSyncExternalStore(subscribe, () => location.pathname + location.search);
export function Link({ href, children, ...props }: AnchorHTMLAttributes<HTMLAnchorElement> & { href: string }) {
  return (
    <a
      {...props}
      href={urlFor(href)}
      onClick={(e) => {
        if (e.button || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || props.target) return;
        e.preventDefault();
        navigate(href);
      }}
    >
      {children}
    </a>
  );
}
