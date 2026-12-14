// Entry point: wires Story Readiness to the real page, to SDP's REST API and to SDP, the parent window.
import { createBridge, parseContext, restClientFromContext } from '@merito-sdp-amplifiers/sdk';
import { startApp } from './app.ts';
import { saveChange } from './fixes.ts';
import { loadStory } from './story.ts';

const root = document.getElementById('app');
if (root) {
  const context = parseContext();
  const api = restClientFromContext(context, { clientType: 'merito-story-readiness' });
  const app = startApp({
    root,
    window,
    bridge: createBridge(context),
    load: (id) => loadStory(api, id),
    save: (id, change) => saveChange(api, id, change),
  });
  root.addEventListener('click', (event) => {
    const action = (event.target as HTMLElement).closest<HTMLElement>('[data-action]')?.dataset
      .action;
    if (action === 'refresh') app.refresh();
    if (action === 'add-criteria') void app.applyFix({ kind: 'criteria' });
    if (action === 'save-estimate') {
      const points = root.querySelector<HTMLInputElement>('#story-points')?.value ?? '';
      void app.applyFix({ kind: 'estimate', points });
    }
  });
}
