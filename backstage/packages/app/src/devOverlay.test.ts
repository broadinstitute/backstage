import { installDevOverlayWorkarounds } from './devOverlay';

describe('installDevOverlayWorkarounds', () => {
  it('delivers ResizeObserver callbacks on the next animation frame', () => {
    const frames: Array<() => void> = [];
    const received: string[] = [];

    class FakeResizeObserver {
      constructor(readonly callback: ResizeObserverCallback) {}
      observe() {}
      unobserve() {}
      disconnect() {}
      fire() {
        this.callback([], this as unknown as ResizeObserver);
      }
    }

    const win = {
      ResizeObserver: FakeResizeObserver as unknown as typeof ResizeObserver,
      requestAnimationFrame: (cb: () => void) => frames.push(cb),
      addEventListener: jest.fn(),
    };

    installDevOverlayWorkarounds(win as any);

    const observer = new win.ResizeObserver(() => received.push('called'));
    (observer as unknown as FakeResizeObserver).fire();

    expect(received).toEqual([]);
    frames.forEach(frame => frame());
    expect(received).toEqual(['called']);
  });

  it('stops only ResizeObserver loop errors from reaching other listeners', () => {
    const win = {
      ResizeObserver: undefined,
      requestAnimationFrame: jest.fn(),
      addEventListener: jest.fn(),
    };

    installDevOverlayWorkarounds(win as any);

    const [type, handler, capture] = win.addEventListener.mock.calls[0];
    expect(type).toBe('error');
    expect(capture).toBe(true);

    const swallowed = { message: 'ResizeObserver loop completed with undelivered notifications.', stopImmediatePropagation: jest.fn() };
    handler(swallowed);
    expect(swallowed.stopImmediatePropagation).toHaveBeenCalled();

    const other = { message: 'TypeError: x is not a function', stopImmediatePropagation: jest.fn() };
    handler(other);
    expect(other.stopImmediatePropagation).not.toHaveBeenCalled();
  });
});
