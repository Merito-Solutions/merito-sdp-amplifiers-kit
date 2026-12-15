import type { AmplifierContext, Bridge, ContextSource } from '@merito-sdp-amplifiers/sdk';
import { onContextChange, parseContext } from '@merito-sdp-amplifiers/sdk';

const escapeHtml = (value: string) => value.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

/** Renders the context SDP passed in, so you can check the action's URL tokens. */
export function render(context: AmplifierContext): string {
  const rows: [string, string | undefined][] = [
    ['Shared space', context.sharedSpace],
    ['Workspace', context.workspace],
    ['Entity type', context.entityType],
    ['Selected', context.entityIds.join(', ') || 'None'],
    ['All selected', String(context.allSelected)],
    ['Selection capped', String(context.selectionCapped)],
    ['SDP URL', context.octaneUrl],
    ['User', context.userLogin],
  ];
  const list = rows
    .map(([label, value]) => `<dt>${label}</dt><dd>${escapeHtml(value ?? 'Not provided')}</dd>`)
    .join('');
  return `<h1>Context Inspector</h1><dl>${list}</dl>`;
}

export interface AppOptions {
  /** Where the plugin renders. */
  readonly root: { innerHTML: string };
  /** The plugin's window: its URL and hash changes. */
  readonly window: ContextSource;
  /** Sends events to SDP. */
  readonly bridge: Bridge;
}

/** Renders the plugin and re-renders when the user selects other entities. Returns a stop function. */
export function startApp({ root, window, bridge }: AppOptions): () => void {
  const show = (context: AmplifierContext) => {
    root.innerHTML = render(context);
  };
  try {
    show(parseContext(window.location.href));
  } catch (error) {
    bridge.reportError(`Context Inspector failed to start: ${String(error)}`);
    throw error;
  }
  return onContextChange(show, window);
}
