/**
 * Reads the context SDP passes to an Amplifier through URL tokens (us#21010).
 *
 * SDP replaces placeholders such as {entity_ids} in an action's URL before loading it. Following
 * OpenText's guidance, Amplifiers put stable values in the query string and selection values in the
 * hash: `...index.html?shared_space={shared_space}&workspace={workspace}#entity_ids={entity_ids}`.
 * A selection change then arrives as a hash change, without reloading the Amplifier.
 *
 * Name each URL parameter after its token, as below.
 */

/** SDP sends at most this many IDs in entity_ids; use `query` to read the full set. */
export const MAX_ENTITY_IDS = 500;

export interface AmplifierContext {
  /** {shared_space}: the space ID. */
  readonly sharedSpace: string | undefined;
  /** {workspace}: the workspace ID. */
  readonly workspace: string | undefined;
  /** {entity_ids}: the selected entity IDs, in order. Empty when none were sent. */
  readonly entityIds: readonly string[];
  /** {entity_type}: the aggregated type of the selection, such as `work_item`. */
  readonly entityType: string | undefined;
  /** {query}: the REST filter for the current grid or board view. */
  readonly query: string | undefined;
  /** {all_selected}: whether every item in the view is selected. */
  readonly allSelected: boolean;
  /**
   * True when entityIds may not be the whole selection: all items are selected, or SDP sent the
   * 500-item maximum. Read the full set with `query` instead.
   */
  readonly selectionCapped: boolean;
  /** {octane_url}: the base URL of the SDP site. */
  readonly octaneUrl: string | undefined;
  /** {xsrf_token}: the token for the XSRF-HEADER header on PUT, POST and DELETE requests. */
  readonly xsrfToken: string | undefined;
  /** {user_login}: the signed-in user's login name. */
  readonly userLogin: string | undefined;
  /** {user_email}: the signed-in user's email address. */
  readonly userEmail: string | undefined;
  /** {panel_id}: identifies the panel when posting messages back to SDP. */
  readonly panelId: string | undefined;
  /** {dialog_id}: identifies the dialog when posting messages back to SDP. */
  readonly dialogId: string | undefined;
  /** Every parameter received, after decoding. Hash values override query values. */
  readonly params: Readonly<Record<string, string>>;
}

/** A value SDP left as a literal placeholder, such as "{entity_ids}", is treated as missing. */
function isPlaceholder(value: string): boolean {
  return /^\{[a-z_.]+\}$/i.test(value);
}

function readParams(search: string, hash: string): Record<string, string> {
  const params: Record<string, string> = {};
  for (const part of [search.replace(/^\?/, ''), hash.replace(/^#/, '')]) {
    for (const [name, value] of new URLSearchParams(part)) {
      if (!isPlaceholder(value)) {
        params[name] = value;
      }
    }
  }
  return params;
}

function optional(value: string | undefined): string | undefined {
  return value === undefined || value === '' ? undefined : value;
}

/** Parses the Amplifier's URL (by default the current page) into a typed context. */
export function parseContext(url: string | URL = globalThis.location.href): AmplifierContext {
  const { search, hash } = new URL(url);
  const params = readParams(search, hash);
  const entityIds = (params.entity_ids ?? '')
    .split(',')
    .map((id) => id.trim())
    .filter((id) => id !== '');
  const allSelected = params.all_selected?.toLowerCase() === 'true';

  return {
    sharedSpace: optional(params.shared_space),
    workspace: optional(params.workspace),
    entityIds,
    entityType: optional(params.entity_type),
    query: optional(params.query),
    allSelected,
    selectionCapped: allSelected || entityIds.length >= MAX_ENTITY_IDS,
    octaneUrl: optional(params.octane_url)?.replace(/\/+$/, ''),
    xsrfToken: optional(params.xsrf_token),
    userLogin: optional(params.user_login),
    userEmail: optional(params.user_email),
    panelId: optional(params.panel_id),
    dialogId: optional(params.dialog_id),
    params,
  };
}

/** The parts of `window` that onContextChange needs; a stand-in can be passed in tests. */
export interface ContextSource {
  readonly location: { readonly href: string };
  addEventListener(type: 'hashchange', listener: () => void): void;
  removeEventListener(type: 'hashchange', listener: () => void): void;
}

/**
 * Calls `listener` with the new context whenever the hash changes, for example when the user selects
 * other entities while the side panel is open. Returns a function that stops listening.
 */
export function onContextChange(
  listener: (context: AmplifierContext) => void,
  source: ContextSource = globalThis as unknown as ContextSource,
): () => void {
  const handler = () => listener(parseContext(source.location.href));
  source.addEventListener('hashchange', handler);
  return () => source.removeEventListener('hashchange', handler);
}
