// Entry point: wires Feature Work Items to the real page, to SDP's REST API and to SDP, the parent window.
import { createBridge, parseContext, restClientFromContext } from '@merito-sdp-amplifiers/sdk';
import { startApp } from './app.ts';
import { loadWorkItems } from './work-items.ts';

const root = document.getElementById('app');
if (root) {
  const context = parseContext();
  const api = restClientFromContext(context, { clientType: 'merito-feature-work-items' });
  const app = startApp({
    root,
    window,
    bridge: createBridge(context),
    load: (ids) => loadWorkItems(api, ids),
  });
  root.addEventListener('click', (event) => {
    const target = event.target as HTMLElement;
    if (target.closest('[data-action="refresh"]')) app.refresh();
    const open = target.closest<HTMLElement>('[data-open]');
    if (open?.dataset.open) app.open(open.dataset.open);
  });
}
