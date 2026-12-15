import '@backstage/cli/asset-types';
// Must come first so ResizeObserver is wrapped before any component uses it.
import './devOverlay';
import React from 'react';
import ReactDOM from 'react-dom/client';
import '@backstage/ui/css/styles.css';
import app from './App';

ReactDOM.createRoot(document.getElementById('root')!).render(app);
