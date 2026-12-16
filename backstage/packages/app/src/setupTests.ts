import '@testing-library/jest-dom';

// jsdom doesn't implement screen.orientation, which react-aria (via
// react-aria-components >= 1.22) reads as soon as it is imported.
if (!window.screen.orientation) {
    Object.defineProperty(window.screen, 'orientation', {
        configurable: true,
        value: {
            angle: 0,
            type: 'landscape-primary',
            addEventListener: () => {},
            removeEventListener: () => {},
        },
    });
}

// Suppress Material-UI warnings in tests
const originalError = console.error;
const originalWarn = console.warn;

beforeAll(() => {
    console.error = (...args) => {
        const message = String(args[0]);
        if (
            message.includes('findDOMNode is deprecated') ||
            message.includes(
                'Warning: Failed prop type: Material-UI: The `anchorEl` prop',
            ) ||
            message.includes(
                'Material-UI: The `anchorEl` prop provided to the component is invalid',
            )
        ) {
            return;
        }
        originalError.call(console, ...args);
    };

    console.warn = (...args) => {
        const message = String(args[0]);
        if (
            message.includes('Material-UI: The `anchorEl` prop') ||
            message.includes(
                'The anchor element should be part of the document layout',
            )
        ) {
            return;
        }
        originalWarn.call(console, ...args);
    };
});

afterAll(() => {
    console.error = originalError;
    console.warn = originalWarn;
});
