// Entry point for the widget page: wires it to the real page and to the SDP dashboard.
import { createWidgetBridge, parseContext } from '@merito-sdp-amplifiers/sdk';
import { startWidget } from './widget.ts';

const root = document.getElementById('app');
if (root) {
  const widget = await startWidget({ root, bridge: createWidgetBridge(parseContext()) });
  root.addEventListener('click', (event) => {
    if ((event.target as HTMLElement).id === 'open') widget.open();
  });
}
