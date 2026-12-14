import type { AmplifierContext, Bridge, ContextSource } from '@merito-sdp-amplifiers/sdk';
import { onContextChange, parseContext, SdpRestError } from '@merito-sdp-amplifiers/sdk';
import { checkReadiness } from './rules.ts';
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

const REFRESH = '<button type="button" data-action="refresh">Refresh</button>';

function renderChecklist(story: ReadinessStory): string {
  const readiness = checkReadiness(story);
  const rules = readiness.results
    .map((rule) => {
      const status = rule.passed ? 'Pass' : 'Fail';
      const fix = rule.fix ? `<p class="fix">${escapeHtml(rule.fix)}</p>` : '';
      return `<li class="${status.toLowerCase()}"><span class="status">${status}</span> <strong>${rule.label}</strong> <span class="detail">${escapeHtml(rule.detail)}</span>${fix}</li>`;
    })
    .join('');
  const verdict = readiness.ready ? 'Ready' : 'Not ready';
  return `<h2>${escapeHtml(story.name)}</h2>
<p class="verdict ${readiness.ready ? 'ready' : 'not-ready'}"><strong>${verdict}</strong>: ${readiness.passed} of ${readiness.total} rules passed</p>
<ul class="rules">${rules}</ul>
<p class="meta">Phase: ${escapeHtml(story.phase ?? 'Unknown')}</p>
${REFRESH}`;
}

function renderBody(state: ViewState): string {
  switch (state.kind) {
    case 'select':
      return '<p>Select one story to check its readiness.</p>';
    case 'loading':
      return `<p aria-busy="true">Loading story ${escapeHtml(state.id)}…</p>`;
    case 'error':
      return `<p role="alert">Couldn't load story ${escapeHtml(state.id)}: ${escapeHtml(state.message)}</p>${REFRESH}`;
    case 'loaded':
      return renderChecklist(state.story);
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

export interface App {
  /** Reloads the selected story and re-runs the rules. */
  refresh(): void;
  /** Stops following the selection and ignores loads still in flight. */
  stop(): void;
}

/**
 * Loads the selected story and shows its readiness checklist, again whenever the selection changes or
 * the user clicks Refresh. A load that finishes after a newer one has started is ignored.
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
  return {
    refresh: () => check(context),
    stop: () => {
      current++;
      stop();
    },
  };
}
