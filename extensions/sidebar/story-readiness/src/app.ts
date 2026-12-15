import type { AmplifierContext, Bridge, ContextSource } from '@merito-sdp-amplifiers/sdk';
import {
  onContextChange,
  parseContext,
  SdpRestError,
  subtypeLabel,
  WrongSubtypeError,
} from '@merito-sdp-amplifiers/sdk';
import { changeFor, type Fix, type StoryChange } from './fixes.ts';
import { checkReadiness, type RuleResult } from './rules.ts';
import type { ReadinessStory } from './story.ts';

export type ViewState =
  | { readonly kind: 'select' }
  | { readonly kind: 'loading'; readonly id: string }
  | {
      readonly kind: 'loaded';
      readonly story: ReadinessStory;
      /** True while a fix is being saved: the fix controls are disabled. */
      readonly saving?: boolean;
      /** Why the last fix wasn't saved. */
      readonly notice?: string;
    }
  | { readonly kind: 'error'; readonly id: string; readonly message: string }
  /** The selected work item isn't a user story, such as a defect (defect#19026). */
  | { readonly kind: 'not-story'; readonly id: string; readonly subtype: string };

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

function renderFixControl(rule: RuleResult, saving: boolean): string {
  const disabled = saving ? ' disabled' : '';
  switch (rule.id) {
    case 'acceptance-criteria':
      return `<button type="button" data-action="add-criteria"${disabled}>Add acceptance criteria</button>`;
    case 'estimate':
      return `<label>Story points <input id="story-points" type="number" min="1" step="1" inputmode="numeric"${disabled} /></label> <button type="button" data-action="save-estimate"${disabled}>Save estimate</button>`;
    default:
      return '';
  }
}

function renderChecklist(story: ReadinessStory, saving: boolean, notice?: string): string {
  const readiness = checkReadiness(story);
  const rules = readiness.results
    .map((rule) => {
      const status = rule.passed ? 'Pass' : 'Fail';
      const fix = rule.fix
        ? `<div class="fix"><p>${escapeHtml(rule.fix)}</p>${renderFixControl(rule, saving)}</div>`
        : '';
      return `<li class="${status.toLowerCase()}"><span class="status">${status}</span> <strong>${rule.label}</strong> <span class="detail">${escapeHtml(rule.detail)}</span>${fix}</li>`;
    })
    .join('');
  const verdict = readiness.ready ? 'Ready' : 'Not ready';
  return `<h2>${escapeHtml(story.name)}</h2>
<p class="verdict ${readiness.ready ? 'ready' : 'not-ready'}"><strong>${verdict}</strong>: ${readiness.passed} of ${readiness.total} rules passed</p>
${notice ? `<p role="alert">Couldn't save the fix: ${escapeHtml(notice)}</p>` : ''}${saving ? '<p aria-busy="true">Saving…</p>' : ''}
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
    case 'not-story':
      return `<p class="not-story">Story Readiness checks user stories. Item ${escapeHtml(state.id)} is ${subtypeLabel(state.subtype)}.</p>`;
    case 'error':
      return `<p role="alert">Couldn't load story ${escapeHtml(state.id)}: ${escapeHtml(state.message)}</p>${REFRESH}`;
    case 'loaded':
      return renderChecklist(state.story, state.saving ?? false, state.notice);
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
  /** Saves a change to a story. */
  readonly save: (id: string, change: StoryChange) => Promise<void>;
}

export interface App {
  /** Reloads the selected story and re-runs the rules. */
  refresh(): void;
  /**
   * Saves a fix to the loaded story, asks SDP to refresh it and re-checks it. A failed save shows why and
   * leaves the panel's story as it was. Does nothing unless a story is loaded and no fix is saving.
   */
  applyFix(fix: Fix): Promise<void>;
  /** Stops following the selection and ignores loads still in flight. */
  stop(): void;
}

/**
 * Loads the selected story and shows its readiness checklist, again whenever the selection changes or
 * the user clicks Refresh. A load that finishes after a newer one has started is ignored.
 */
export function startApp({ root, window, bridge, load, save }: AppOptions): App {
  let current = 0;
  let state: ViewState = { kind: 'select' };
  // Set by the first check, which runs before startApp returns.
  let context!: AmplifierContext;
  const show = (next: ViewState) => {
    state = next;
    root.innerHTML = render(next);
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
        request === current &&
        show(
          error instanceof WrongSubtypeError
            ? { kind: 'not-story', id, subtype: error.subtype }
            : { kind: 'error', id, message: describeError(error) },
        ),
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
    applyFix: async (fix) => {
      if (state.kind !== 'loaded' || state.saving) return;
      const { story } = state;
      let change: StoryChange;
      try {
        change = changeFor(story, fix);
      } catch (error) {
        show({ kind: 'loaded', story, notice: describeError(error) });
        return;
      }
      const request = ++current;
      show({ kind: 'loaded', story, saving: true });
      try {
        await save(story.id, change);
      } catch (error) {
        if (request === current) show({ kind: 'loaded', story, notice: describeError(error) });
        return;
      }
      bridge.refreshEntity(context.entityType ?? 'story', [story.id]);
      if (request === current) check(context);
    },
    stop: () => {
      current++;
      stop();
    },
  };
}
