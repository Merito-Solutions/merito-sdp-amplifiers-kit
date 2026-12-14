import type { AmplifierContext, Bridge, ContextSource } from '@merito-sdp-amplifiers/sdk';
import { onContextChange, parseContext, SdpRestError } from '@merito-sdp-amplifiers/sdk';
import type { Chain } from './chain.ts';

export type ViewState =
  | { readonly kind: 'select' }
  | { readonly kind: 'loading'; readonly id: string }
  | { readonly kind: 'loaded'; readonly chain: Chain }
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

const REFRESH = '<button type="button" data-action="refresh">Refresh</button>';

function renderSummary(chain: Chain): string {
  const ran = chain.tests.filter((t) => t.latestRun).length;
  const rows: [string, string][] = [
    ['Tests', String(chain.tests.length)],
    ['Tests with a run', String(ran)],
    ['Defects', String(chain.defects.length)],
  ];
  const list = rows.map(([label, value]) => `<dt>${label}</dt><dd>${value}</dd>`).join('');
  const truncated = chain.runsTruncated
    ? '<p role="status">Some latest runs may be missing: the story has more runs than the panel reads.</p>'
    : '';
  return `<h2>Story ${escapeHtml(chain.storyId)}</h2><dl>${list}</dl>${truncated}${REFRESH}`;
}

function renderBody(state: ViewState): string {
  switch (state.kind) {
    case 'select':
      return '<p>Select one story to see its tests, runs and defects.</p>';
    case 'loading':
      return `<p aria-busy="true">Loading story ${escapeHtml(state.id)}…</p>`;
    case 'error':
      return `<p role="alert">Couldn't load story ${escapeHtml(state.id)}: ${escapeHtml(state.message)}</p>${REFRESH}`;
    case 'loaded':
      return renderSummary(state.chain);
  }
}

export function render(state: ViewState): string {
  return `<h1>Traceability</h1>${renderBody(state)}`;
}

export interface AppOptions {
  /** Where the plugin renders. */
  readonly root: { innerHTML: string };
  /** The plugin's window: its URL and hash changes. */
  readonly window: ContextSource;
  /** Sends events to SDP. */
  readonly bridge: Bridge;
  /** Loads a story's chain by ID. */
  readonly load: (id: string) => Promise<Chain>;
}

export interface App {
  /** Reloads the selected story's chain. */
  refresh(): void;
  /** Stops following the selection and ignores loads still in flight. */
  stop(): void;
}

/**
 * Loads the selected story's chain and shows it, again whenever the selection changes or the user
 * clicks Refresh. A load that finishes after a newer one has started is ignored.
 */
export function startApp({ root, window, bridge, load }: AppOptions): App {
  let current = 0;
  // Set by the first check, which runs before startApp returns.
  let context!: AmplifierContext;
  const show = (state: ViewState) => {
    root.innerHTML = render(state);
  };
  const check = (next: AmplifierContext) => {
    context = next;
    const request = ++current;
    const id = selectedId(next);
    if (!id) {
      show({ kind: 'select' });
      return;
    }
    show({ kind: 'loading', id });
    load(id).then(
      (chain) => request === current && show({ kind: 'loaded', chain }),
      (error: unknown) =>
        request === current && show({ kind: 'error', id, message: describeError(error) }),
    );
  };
  try {
    check(parseContext(window.location.href));
  } catch (error) {
    bridge.reportError(`Traceability failed to start: ${String(error)}`);
    throw error;
  }
  const stop = onContextChange(check, window);
  return {
    refresh: () => check(context),
    stop: () => {
      current++;
      stop();
    },
  };
}
