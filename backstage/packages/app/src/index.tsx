import '@backstage/cli/asset-types';
import React from 'react';
import ReactDOM from 'react-dom/client';
import '@backstage/ui/css/styles.css';
import app from './App';

// Dev only: react-aria popovers (BUI Combobox/Select/Menu) size themselves to
// their trigger, which makes the browser report "ResizeObserver loop ..." on
// first open. It is a harmless notification, but the webpack dev server
// overlay turns every window `error` event into a full-screen error. Swallow
// just these two messages (capture phase, so we run before the overlay's
// listener); all other errors still reach the overlay.
if (process.env.NODE_ENV === 'development') {
  const resizeObserverMessages = [
    'ResizeObserver loop completed with undelivered notifications.',
    'ResizeObserver loop limit exceeded',
  ];
  window.addEventListener(
    'error',
    event => {
      if (resizeObserverMessages.includes(event.message)) {
        event.stopImmediatePropagation();
      }
    },
    true,
  );
}

ReactDOM.createRoot(document.getElementById('root')!).render(app);
