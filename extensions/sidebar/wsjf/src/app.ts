import type { AmplifierContext, Bridge, ContextSource } from '@merito-sdp-amplifiers/sdk';
import { onContextChange, parseContext, SdpRestError } from '@merito-sdp-amplifiers/sdk';
import { costOfDelay, parseJobSize, type WsjfFeature, wsjf } from './wsjf.ts';

export type ViewState =
  | { readonly kind: 'select'; readonly several: boolean }
  | { readonly kind: 'loading'; readonly id: string }
  | {
      readonly kind: 'loaded';
      readonly feature: WsjfFeature;
      readonly saving?: boolean;
      /** A message after a save: saved, or why it wasn't. */
      readonly notice?: { readonly ok: boolean; readonly text: string };
    }
  | { readonly kind: 'error'; readonly id: string; readonly message: string };

const escapeHtml = (value: string) => value.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const show = (n: number | undefined) => (n === undefined ? '–' : String(n));

export function describeError(error: unknown): string {
  if (error instanceof SdpRestError) {
    return `SDP answered HTTP ${error.status}${error.errorCode ? ` (${error.errorCode})` : ''}`;
  }
  return error instanceof Error ? error.message : String(error);
}

const REFRESH = '<button type="button" class="secondary" data-action="refresh">Refresh</button>';

function renderFeature(state: Extract<ViewState, { kind: 'loaded' }>): string {
  const f = state.feature;
  const score = wsjf(f);
  const disabled = state.saving ? ' disabled' : '';
  const notice = state.notice
    ? `<p class="notice ${state.notice.ok ? 'ok' : 'bad'}" role="${state.notice.ok ? 'status' : 'alert'}">${escapeHtml(state.notice.text)}</p>`
    : '';
  const sdp =
    f.sdpScore !== undefined && f.sdpScore !== score
      ? `<p class="merito-muted">SDP's stored WSJF score: ${f.sdpScore}</p>`
      : '';
  return `<h2>${escapeHtml(f.name)}</h2>
<div class="score"><span class="value">${show(score)}</span><span class="label">WSJF</span></div>
${score === undefined ? '<p class="merito-muted">Set the cost of delay fields and a job size to get a WSJF score.</p>' : ''}${sdp}
<dl><dt>Business value</dt><dd>${show(f.businessValue)}</dd><dt>Time criticality</dt><dd>${show(f.timeCriticality)}</dd><dt>RR | OE</dt><dd>${show(f.rroe)}</dd><dt class="total">Cost of delay</dt><dd class="total">${show(costOfDelay(f))}</dd></dl>
<label>Job size <input id="job-size" type="number" min="1" max="100" step="1" inputmode="numeric" value="${f.jobSize ?? ''}"${disabled} /></label>
<button type="button" data-action="save"${disabled}>${state.saving ? 'Saving…' : 'Update job size'}</button>
${notice}${REFRESH}`;
}

function renderBody(state: ViewState): string {
  switch (state.kind) {
    case 'select':
      return `<p>${state.several ? 'Select a single feature' : 'Select a feature'} to see its WSJF score.</p>`;
    case 'loading':
      return `<p aria-busy="true">Loading feature ${escapeHtml(state.id)}…</p>`;
    case 'error':
      return `<p role="alert">Couldn't load feature ${escapeHtml(state.id)}: ${escapeHtml(state.message)}</p>${REFRESH}`;
    case 'loaded':
      return renderFeature(state);
  }
}

export function render(state: ViewState): string {
  return `<h1>WSJF</h1>${renderBody(state)}`;
}

export interface AppOptions {
  readonly root: { innerHTML: string };
  readonly window: ContextSource;
  readonly bridge: Bridge;
  readonly load: (id: string) => Promise<WsjfFeature>;
  readonly save: (id: string, jobSize: number) => Promise<void>;
}

export interface App {
  refresh(): void;
  /** Validates and saves the typed job size, then refreshes the feature in SDP and here. */
  saveJobSize(text: string): Promise<void>;
  stop(): void;
}

export function startApp({ root, window, bridge, load, save }: AppOptions): App {
  let current = 0;
  let context!: AmplifierContext;
  let state: ViewState = { kind: 'select', several: false };
  const set = (next: ViewState) => {
    state = next;
    root.innerHTML = render(next);
  };
  const fetchFeature = (id: string, notice?: { ok: boolean; text: string }) => {
    const request = ++current;
    if (!notice) set({ kind: 'loading', id });
    return load(id).then(
      (feature) => {
        if (request === current) set({ kind: 'loaded', feature, ...(notice ? { notice } : {}) });
      },
      (error: unknown) => {
        if (request === current) set({ kind: 'error', id, message: describeError(error) });
      },
    );
  };
  const check = (next: AmplifierContext) => {
    context = next;
    const id = next.entityIds.length === 1 ? next.entityIds[0] : undefined;
    if (!id) {
      current++;
      set({ kind: 'select', several: next.entityIds.length > 1 });
      return;
    }
    void fetchFeature(id);
  };
  try {
    check(parseContext(window.location.href));
  } catch (error) {
    bridge.reportError(`WSJF failed to start: ${String(error)}`);
    throw error;
  }
  const stop = onContextChange(check, window);
  return {
    refresh: () => check(context),
    saveJobSize: async (text) => {
      if (state.kind !== 'loaded' || state.saving) return;
      const loaded = state;
      const parsed = parseJobSize(text);
      if (typeof parsed === 'string') {
        set({ ...loaded, notice: { ok: false, text: parsed } });
        return;
      }
      const id = loaded.feature.id;
      set({ kind: 'loaded', feature: loaded.feature, saving: true });
      try {
        await save(id, parsed);
      } catch (error) {
        set({
          kind: 'loaded',
          feature: loaded.feature,
          notice: { ok: false, text: `Not saved: ${describeError(error)}` },
        });
        return;
      }
      bridge.refreshEntity('feature', [id]);
      await fetchFeature(id, { ok: true, text: `Job size saved as ${parsed}.` });
    },
    stop: () => {
      current++;
      stop();
    },
  };
}
