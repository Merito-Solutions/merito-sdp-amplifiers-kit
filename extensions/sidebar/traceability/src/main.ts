// Entry point: wires Traceability to the real page, to SDP's REST API and to SDP, the parent window.
import { createBridge, parseContext, restClientFromContext } from '@merito-sdp-amplifiers/sdk';
import { startApp } from './app.ts';
import { loadChain } from './chain.ts';

const root = document.getElementById('app');
if (root) {
  const context = parseContext();
  const api = restClientFromContext(context, { clientType: 'merito-traceability' });
  const app = startApp({
    root,
    window,
    bridge: createBridge(context),
    load: (id) => loadChain(api, id),
  });
  root.addEventListener('click', (event) => {
    if ((event.target as HTMLElement).closest('[data-action="refresh"]')) app.refresh();
  });
}
