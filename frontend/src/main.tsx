import React from 'react';
import ReactDOM from 'react-dom/client';
import { App } from './App';
import './tokens.css';
import './index.css';

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>,
);

// Register Progressive Web App Service Worker (required for Web Push & offline shell)
if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker
      .register('/sw.js', { scope: '/' })
      .catch((err) => console.debug('[PWA] Service worker registration note:', err));
  });
}

