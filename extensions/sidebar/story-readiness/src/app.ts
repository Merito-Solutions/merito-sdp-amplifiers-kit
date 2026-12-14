import type { AmplifierContext, Bridge, ContextSource } from '@merito-sdp-amplifiers/sdk';
import { onContextChange, parseContext, SdpRestError } from '@merito-sdp-amplifiers/sdk';
import type { ReadinessStory } from './story.ts';

export type ViewState =
  | { readonly kind: 'select' }
  | { readonly kind: 'loading'; readonly id: string }
  | { readonly kind: 'loaded'; readonly story: ReadinessStory }
  | { readonly kind: 'error'; readonly id: string; readonly message: string };

const escapeHtml = (value: string) => value.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

/** The single selected story's ID, or undefined when none or several are selected. */
export function selectedId(context: AmplifierContext): string | undefined {
  return context.entityIds.length === 1 ? context.entityIds[0] : undefined;
}

/** A short, readable reason for a failed load. */
export function describeError(error: unknown): string {
  if (error instanceof SdpRestError) {
    return `SDP answered HTTP ${error.status}${error.errorCode ? ` (${error.errorCode})` : ''}`;
  }
  return error instanceof Error ? error.message : String(error);
}

function renderBody(state: ViewState): string {
  switch (state.kind) {
    case 'select':
      return '<p>Select one story to check its readiness.</p>';
    case 'loading':
      return `<p aria-busy="true">Loading story ${escapeHtml(state.id)}…</p>`;
    case 'error':
      return `<p role="alert">Couldn't load story ${escapeHtml(state.id)}: ${escapeHtml(state.message)}</p>`;
    case 'loaded': {
      const { story } = state;
      const rows: [string, string][] = [
        ['Phase', story.phase ?? 'Unknown'],
        ['Story points', story.storyPoints === undefined ? 'None' : String(story.storyPoints)],
        ['Tests', String(story.testCount)],
      ];
      const list = rows.map(([label, value]) => `<dt>${label}</dt><dd>${escapeHtml(value)}</dd>`);
      return `<h2>${escapeHtml(story.name)}</h2><dl>${list.join('')}</dl>`;
    }
  }
}

export function render(state: ViewState): string {
  return `<h1>Story Readiness</h1>${renderBody(state)}`;
}

export interface AppOptions {
  /** Where the plugin renders. */
  readonly root: { innerHTML: string };
  /** The plugin's window: its URL and hash changes. */
  readonly window: ContextSource;
  /** Sends events to SDP. */
  readonly bridge: Bridge;
  /** Loads a story by ID. */
  readonly load: (id: string) => Promise<ReadinessStory>;
}

/**
 * Loads the selected story and shows it, again whenever the selection changes. A load that finishes
 * after the user has selected another story is ignored. Returns a stop function.
 */
export function startApp({ root, window, bridge, load }: AppOptions): () => void {
  let current = 0;
  const show = (state: ViewState) => {
    root.innerHTML = render(state);
  };
  const check = (context: AmplifierContext) => {
    const request = ++current;
    const id = selectedId(context);
    if (!id) {
      show({ kind: 'select' });
      return;
    }
    show({ kind: 'loading', id });
    load(id).then(
      (story) => request === current && show({ kind: 'loaded', story }),
      (error: unknown) =>
        request === current && show({ kind: 'error', id, message: describeError(error) }),
    );
  };
  try {
    check(parseContext(window.location.href));
  } catch (error) {
    bridge.reportError(`Story Readiness failed to start: ${String(error)}`);
    throw error;
  }
  const stop = onContextChange(check, window);
  return () => {
    current++;
    stop();
  };
}
