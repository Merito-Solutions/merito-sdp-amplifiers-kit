// Entry point: wires the plugin to the real page and to SDP, the parent window.
import { createBridge, parseContext } from '@merito-sdp-amplifiers/sdk';
import { startApp } from './app.ts';

const root = document.getElementById('app');
if (root) {
  startApp({ root, window, bridge: createBridge(parseContext()) });
}
