import type { AmplifierContext, Bridge, ContextSource } from '@merito-sdp-amplifiers/sdk';
import { onContextChange, parseContext, SdpRestError } from '@merito-sdp-amplifiers/sdk';
import { escapeHtml, renderWorkItems } from './view.ts';
import type { FeatureWorkItems } from './work-items.ts';

export type ViewState =
  | { readonly kind: 'select' }
  | { readonly kind: 'loading'; readonly count: number }
  | { readonly kind: 'loaded'; readonly data: FeatureWorkItems }
  | { readonly kind: 'error'; readonly message: string };

/** A short, readable reason for a failed load. */
export function describeError(error: unknown): string {
  if (error instanceof SdpRestError) {
    return `SDP answered HTTP ${error.status}${error.errorCode ? ` (${error.errorCode})` : ''}`;
  }
  return error instanceof Error ? error.message : String(error);
}

const REFRESH = '<button type="button" data-action="refresh">Refresh</button>';

function renderBody(state: ViewState): string {
  switch (state.kind) {
    case 'select':
      return '<p>Select one or more features to see their stories, defects and quality stories.</p>';
    case 'loading':
      return `<p aria-busy="true">Loading ${state.count === 1 ? '1 feature' : `${state.count} features`}…</p>`;
    case 'error':
      return `<p role="alert">Couldn't load the work items: ${escapeHtml(state.message)}</p>${REFRESH}`;
    case 'loaded':
      return renderWorkItems(state.data) + REFRESH;
  }
}

export function render(state: ViewState): string {
  return `<h1>Feature Work Items</h1>${renderBody(state)}`;
}

export interface AppOptions {
  readonly root: { innerHTML: string };
  readonly window: ContextSource;
  readonly bridge: Bridge;
  /** Loads the given features' work items. */
  readonly load: (featureIds: readonly string[]) => Promise<FeatureWorkItems>;
}

export interface App {
  /** Reloads the selected features. */
  refresh(): void;
  /** Opens a work item or feature in SDP. */
  open(id: string): void;
  /** Stops following the selection and ignores loads still in flight. */
  stop(): void;
}

/**
 * Shows the selected features' child work items, again whenever the selection changes or the user
 * clicks Refresh. A load that finishes after a newer one has started is ignored.
 */
export function startApp({ root, window, bridge, load }: AppOptions): App {
  let current = 0;
  let context!: AmplifierContext;
  const show = (state: ViewState) => {
    root.innerHTML = render(state);
  };
  const check = (next: AmplifierContext) => {
    context = next;
    const request = ++current;
    const ids = next.entityIds;
    if (ids.length === 0) {
      show({ kind: 'select' });
      return;
    }
    show({ kind: 'loading', count: ids.length });
    load(ids).then(
      (data) => request === current && show({ kind: 'loaded', data }),
      (error: unknown) =>
        request === current && show({ kind: 'error', message: describeError(error) }),
    );
  };
  try {
    check(parseContext(window.location.href));
  } catch (error) {
    bridge.reportError(`Feature Work Items failed to start: ${String(error)}`);
    throw error;
  }
  const stop = onContextChange(check, window);
  return {
    refresh: () => check(context),
    open: (id) => bridge.displayEntity('work_item', id),
    stop: () => {
      current++;
      stop();
    },
  };
}
