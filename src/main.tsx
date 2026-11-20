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
