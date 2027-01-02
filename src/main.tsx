import {StrictMode} from 'react';
import {createRoot} from 'react-dom/client';
import App from './App.tsx';
import './index.css';
import {isNativePlatform} from './lib/devicePlatform';

const root = createRoot(document.getElementById('root')!);

if (isNativePlatform()) {
  // Android app: app-first UI (bottom tabs, dashboard). Loaded lazily, so the website bundle is unaffected.
  import('./native/bootstrap').then((m) => m.bootNative(root));
} else {
  // A page that was open while a new version went live can miss a file: load the page again (at most once a minute).
  window.addEventListener('vite:preloadError', (e) => {
    try {
      if (Date.now() - Number(sessionStorage.getItem('cm-reloaded') || 0) < 60000) return;
      sessionStorage.setItem('cm-reloaded', String(Date.now()));
    } catch { return; }
    e.preventDefault();
    window.location.reload();
  });

  // Register PWA Service Worker for mobile installability & caching
  if ('serviceWorker' in navigator) {
    window.addEventListener('load', () => {
      navigator.serviceWorker.register('/sw.js').catch((err) => {
        console.warn('Service worker registration note:', err);
      });
    });
  }

  root.render(
    <StrictMode>
      <App />
    </StrictMode>,
  );
}
