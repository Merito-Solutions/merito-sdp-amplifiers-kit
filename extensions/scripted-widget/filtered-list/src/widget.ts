import type { WidgetBridge, WidgetConfiguration } from '@merito-sdp-amplifiers/sdk';
import { escapeHtml, FILTER_ID, labelOf, settingsOf } from './settings.ts';

export interface WidgetView {
  readonly subtype?: string | undefined;
  readonly filtered?: boolean;
  readonly error?: string;
}

/** Renders the dashboard widget. */
export function renderWidget(view: WidgetView): string {
  if (view.error) return `<p class="error">${escapeHtml(view.error)}</p>`;
  if (!view.subtype) return '<p>Open the widget configuration and choose what to show.</p>';
  const label = escapeHtml(labelOf(view.subtype));
  const scope = view.filtered ? 'that match the filter' : 'in the workspace';
  return `<h1>${label}</h1><p>${label} ${scope}.</p><button id="open" type="button">Open as a list</button>`;
}

export interface WidgetOptions {
  readonly root: { innerHTML: string };
  readonly bridge: WidgetBridge;
}

export interface Widget {
  /** Opens the matching work items as a list in SDP. */
  open(): void;
  /** Stops following configuration changes. */
  stop(): void;
}

/** Reads the configuration, renders, and re-renders whenever SDP sends a new configuration. */
export async function startWidget({ root, bridge }: WidgetOptions): Promise<Widget> {
  let current: { subtype?: string | undefined; query: string } = { query: '' };

  const show = async (config: WidgetConfiguration) => {
    const { subtype, filter } = settingsOf(config);
    try {
      const query =
        subtype && filter !== undefined
          ? await bridge.convertFilterToQuery(FILTER_ID, filter, 'work_item')
          : '';
      current = { subtype, query };
      root.innerHTML = renderWidget({ subtype, filtered: query !== '' });
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      bridge.reportError(`Filtered List: ${message}`);
      root.innerHTML = renderWidget({ error: `Could not load the widget: ${message}` });
    }
  };

  // Subscribe only after the first read, so its reply isn't rendered twice.
  await show(await bridge.readConfiguration());
  const stop = bridge.onConfiguration((config) => void show(config));

  return {
    open() {
      if (!current.subtype) return;
      bridge.displayEntityList({
        entityType: 'work_item',
        subtypes: [current.subtype],
        query: current.query,
        title: `Filtered List: ${labelOf(current.subtype)}`,
      });
    },
    stop,
  };
}
