import { createRoot } from 'react-dom/client';
import App from './Shell';
import './fonts.css';
import './index.css';
import './theme.css';
import './conversation.css';

if (location.pathname==='/' && new URLSearchParams(location.search).has('case')) {
  history.replaceState(null,'','/report'+location.search+location.hash);
}
createRoot(document.getElementById('root')!).render(<App />);

// Offline shell: cache app, translations and extraction rules.
if ('serviceWorker' in navigator && import.meta.env.PROD) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('/sw.js').catch(() => {
      /* offline caching is a bonus, never block the app */
    });
  });
}
