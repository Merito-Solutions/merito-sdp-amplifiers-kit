// Entry point for the configuration page: wires it to the real page and to SDP's configuration dialog.
import { createWidgetBridge, parseContext } from '@merito-sdp-amplifiers/sdk';
import { startConfiguration } from './configure.ts';

const root = document.getElementById('app');
if (root) {
  const page = await startConfiguration({ root, bridge: createWidgetBridge(parseContext()) });
  root.addEventListener('change', (event) => {
    const target = event.target as HTMLSelectElement;
    if (target.id === 'subtype' && target.value) page.chooseSubtype(target.value);
  });
  root.addEventListener('click', (event) => {
    if ((event.target as HTMLElement).id === 'filter') void page.chooseFilter();
  });
}
