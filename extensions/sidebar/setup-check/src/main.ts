// Entry point: wires Setup Check to the real page and to SDP, the parent window.
import {
  createBridge,
  onContextChange,
  parseContext,
  restClientFromContext,
} from '@merito-sdp-amplifiers/sdk';
import { type Action, render, runAction, type ViewState } from './app.ts';
import { createChecks } from './checks.ts';

const root = document.getElementById('app');
if (root) {
  const context = parseContext();
  const bridge = createBridge(context);
  const checks = createChecks({
    api: restClientFromContext(context, { clientType: 'merito-setup-check' }),
    bridge,
    fetch: (input, init) => fetch(input, init),
  });
  let state: ViewState = { context, results: [] };
  const show = () => {
    root.innerHTML = render(state);
  };

  onContextChange((next) => {
    state = { context: next, results: [] };
    show();
  });
  root.addEventListener('click', async (event) => {
    const button = (event.target as HTMLElement).closest<HTMLElement>('[data-action]');
    if (!button) return;
    const input = root.querySelector<HTMLInputElement>('#new-name');
    state = await runAction(button.dataset.action as Action, state, checks, input?.value ?? '');
    show();
  });
  show();
}
