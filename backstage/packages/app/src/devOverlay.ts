/**
 * Dev-only workarounds for the webpack dev server error overlay.
 *
 * react-aria popovers (BUI Combobox / Select / Menu) size themselves to their
 * trigger, which makes the browser report "ResizeObserver loop completed with
 * undelivered notifications." on first open. It is a harmless notification,
 * but the dev server overlay turns every window `error` event into a
 * full-screen error. Production builds never show it.
 */

const RESIZE_OBSERVER_MESSAGES = [
  'ResizeObserver loop completed with undelivered notifications.',
  'ResizeObserver loop limit exceeded',
];

type DevWindow = Pick<
  Window & typeof globalThis,
  'ResizeObserver' | 'requestAnimationFrame' | 'addEventListener'
>;

export function installDevOverlayWorkarounds(win: DevWindow) {
  // 1. Fix it at the source: deliver observer callbacks on the next frame, so
  //    a callback that changes layout can't trigger the loop warning.
  const Original = win.ResizeObserver;
  if (Original) {
    win.ResizeObserver = class DeferredResizeObserver extends Original {
      constructor(callback: ResizeObserverCallback) {
        super((entries, observer) => {
          win.requestAnimationFrame(() => callback(entries, observer));
        });
      }
    };
  }

  // 2. Backstop: swallow just these messages before the overlay's listener
  //    (capture phase). All other errors still reach the overlay.
  win.addEventListener(
    'error',
    event => {
      if (RESIZE_OBSERVER_MESSAGES.includes(event.message)) {
        event.stopImmediatePropagation();
      }
    },
    true,
  );
}

if (process.env.NODE_ENV === 'development') {
  installDevOverlayWorkarounds(window);
}
