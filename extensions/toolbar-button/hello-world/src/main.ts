// Entry point: wires the button's page to the real page and to SDP (window.parent in a dialog,
// window.opener in a new tab).
import { createBridge, parseContext } from '@merito-sdp-amplifiers/sdk';
import { startApp } from './app.ts';

const root = document.getElementById('app');
if (root) {
  const app = startApp({
    root,
    url: window.location.href,
    bridge: createBridge(parseContext()),
    closeTab: () => window.close(),
  });
  document.getElementById('done')?.addEventListener('click', () => app.finish());
}
