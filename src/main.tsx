import React from 'react';
import ReactDOM from 'react-dom/client';
import { askPersistentStorage, reconcileSave } from './lib/backup';
import './styles.css';

// Before the game loads: bring the save back from the safety copy if it was lost,
// and ask the browser not to clear this site's data when space runs low.
void askPersistentStorage().then((ok) => { (window as unknown as { __persisted?: boolean }).__persisted = ok; });

reconcileSave('math-monsters').finally(async () => {
  const { default: App } = await import('./App');
  ReactDOM.createRoot(document.getElementById('root')!).render(
    <React.StrictMode>
      <App />
    </React.StrictMode>,
  );
});

// Offline support: only on the built site (not while developing).
if ('serviceWorker' in navigator && import.meta.env.PROD) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register(`${import.meta.env.BASE_URL}sw.js`).catch(() => {});
  });
}
