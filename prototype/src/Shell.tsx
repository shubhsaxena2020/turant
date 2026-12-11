import { useEffect, useRef, useState } from 'react';
import ReportFlow from './App';
import { Head } from './head/Head';
import { Link, useUrl } from './router';
import './shell.css';

export const INTRO = 'https://turant-intro.vercel.app/';
export default function Shell() {
  const url = useUrl();
  const path = location.pathname;
  const report = path === '/report' || path === '/' && new URLSearchParams(location.search).has('case');
  const [menu, setMenu] = useState(false);
  const toggle = useRef<HTMLButtonElement>(null);
  const nav = useRef<HTMLElement>(null);
  useEffect(() => { setMenu(false); }, [url]);
  useEffect(() => {
    if (!menu) return;
    const key = (e: KeyboardEvent) => { if (e.key === 'Escape') { setMenu(false); toggle.current?.focus(); } };
    const outside = (e: PointerEvent) => { if (!nav.current?.contains(e.target as Node)) setMenu(false); };
    document.addEventListener('keydown',key); document.addEventListener('pointerdown',outside);
    return () => { document.removeEventListener('keydown',key); document.removeEventListener('pointerdown',outside); };
  }, [menu]);
  return <div className="shell"><header className="mast" ref={nav}>
    <Link className="brand" href="/"><img src="/head/mark.svg" alt=""/>TURANT</Link>
    <a className="pill" href="tel:1930" data-testid="call-1930-top">Call 1930</a>
    <button className="pill menu-button" ref={toggle} aria-controls="navigation" aria-expanded={menu} onClick={() => setMenu(!menu)}>Menu <span aria-hidden>☰</span></button>
    {menu && <nav className="drawer" id="navigation" aria-label="Main navigation">{[['/','Welcome'],['/report','Report'],['/cases','My cases'],['/signin','Sign in']].map(([to,label])=><Link key={to} href={to} aria-current={path === to ? 'page' : undefined}>{label}</Link>)}<a href={INTRO + '#how'}>How it works ↗</a></nav>}
  </header><div className="layout"><Head path={path} mode={0}/><div className="content" key={url}>
    {report ? <ReportFlow/> : <main className="page"><h1 className="title">Report a <em>fraud.</em></h1><Link href="/report">Report a fraud now</Link></main>}
  </div></div></div>;
}
