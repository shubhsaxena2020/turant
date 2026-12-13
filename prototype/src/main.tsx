import { createRoot } from 'react-dom/client';
import { lazy, Suspense } from 'react';
import App from './Shell';
import { useUrl } from './router';
const Admin = lazy(() => import('./admin/AdminConsole'));
// The team console has its own chrome, so it sits beside the app shell instead of inside it.
function Root() {
  useUrl();
  return location.pathname === '/admin' ? <Suspense fallback={null}><Admin /></Suspense> : <App />;
}
import './fonts.css';
import './index.css';
import './theme.css';
import './conversation.css';
import './warm.css';

if (location.pathname==='/' && new URLSearchParams(location.search).has('case')) {
  history.replaceState(null,'','/report'+location.search+location.hash);
}
createRoot(document.getElementById('root')!).render(<Root />);

// Offline shell: cache app, translations and extraction rules.
if ('serviceWorker' in navigator && import.meta.env.PROD) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('/sw.js').catch(() => {
      /* offline caching is a bonus, never block the app */
    });
  });
}
