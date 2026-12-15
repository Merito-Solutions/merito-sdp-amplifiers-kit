// Entry point: wires Events Reference to the real page and to SDP, the parent window.
import { createBridge, parseContext } from '@merito-sdp-amplifiers/sdk';
import { startApp } from './app.ts';

const root = document.getElementById('app');
if (root) {
  const app = startApp({ root, window, bridge: createBridge(parseContext()) });
  root.addEventListener('click', (event) => {
    const button = (event.target as HTMLElement).closest<HTMLElement>('[data-event]');
    if (button?.dataset.event) void app.send(button.dataset.event);
  });
}
