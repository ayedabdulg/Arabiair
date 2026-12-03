import {createRoot} from 'react-dom/client';
import App from './App.tsx';
import InstallPrompt from './InstallPrompt.tsx';
import './index.css';

createRoot(document.getElementById('root')!).render(
  <>
    <App />
    <InstallPrompt />
  </>
);

// Installable app (PWA): register the service worker after the page has loaded.
if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('/sw.js').catch(() => {});
  });
}
