// Entry point: wires WSJF to the real page, to SDP's REST API and to SDP, the parent window.
import { createBridge, parseContext, restClientFromContext } from '@merito-sdp-amplifiers/sdk';
import { startApp } from './app.ts';
import { loadFeature, saveJobSize } from './wsjf.ts';

const root = document.getElementById('app');
if (root) {
  const context = parseContext();
  const api = restClientFromContext(context, { clientType: 'merito-wsjf' });
  const app = startApp({
    root,
    window,
    bridge: createBridge(context),
    load: (id) => loadFeature(api, id),
    save: (id, jobSize) => saveJobSize(api, id, jobSize),
  });
  root.addEventListener('click', (event) => {
    const target = event.target as HTMLElement;
    if (target.closest('[data-action="refresh"]')) app.refresh();
    if (target.closest('[data-action="save"]')) {
      const input = root.querySelector<HTMLInputElement>('#job-size');
      void app.saveJobSize(input?.value ?? '');
    }
  });
}
