import type { AmplifierContext, Bridge, ContextSource } from '@merito-sdp-amplifiers/sdk';
import { onContextChange, parseContext } from '@merito-sdp-amplifiers/sdk';

const escapeHtml = (value: string) => value.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

/** The URL tokens SDP passes to a sidebar, in the order shown. */
export const TOKENS: readonly [label: string, param: string][] = [
  ['Shared space', 'shared_space'],
  ['Workspace', 'workspace'],
  ['User', 'user_login'],
  ['Email', 'user_email'],
  ['SDP URL', 'octane_url'],
  ['Panel', 'panel_id'],
  ['Entity type', 'entity_type'],
  ['Selected', 'entity_ids'],
  ['All selected', 'all_selected'],
  ['Query', 'query'],
  ['Release', 'context_release'],
  ['Sprint', 'context_sprint'],
  ['Milestone', 'context_milestone'],
  ['Program', 'context_program'],
];

export interface EventAction {
  readonly id: string;
  readonly event: string;
  readonly label: string;
  readonly help: string;
  /** True when the action acts on the first selected entity. */
  readonly needsSelection: boolean;
}

/** The events a sidebar can send to SDP. Dialog events only apply to toolbar buttons. */
export const ACTIONS: readonly EventAction[] = [
  {
    id: 'refresh-entity',
    event: 'octane_refresh_entity',
    label: 'Refresh selected',
    help: 'Reloads the selected entities wherever SDP shows them.',
    needsSelection: true,
  },
  {
    id: 'refresh-list',
    event: 'octane_refresh_list',
    label: 'Refresh list',
    help: 'Reloads the current grid.',
    needsSelection: false,
  },
  {
    id: 'display-entity',
    event: 'octane_display_entity',
    label: 'Open first selected',
    help: "Opens the entity's details.",
    needsSelection: true,
  },
  {
    id: 'select-entity',
    event: 'octane_select_entity',
    label: 'Select first selected',
    help: 'Selects the entity in the grid.',
    needsSelection: true,
  },
  {
    id: 'entity-was-added',
    event: 'octane_entity_was_added',
    label: 'Announce as added',
    help: 'Tells SDP an entity was created, so it can show it.',
    needsSelection: true,
  },
  {
    id: 'read-settings',
    event: 'octane_read_settings',
    label: 'Read settings',
    help: 'Reads the text SDP stores for this panel and user.',
    needsSelection: false,
  },
  {
    id: 'update-settings',
    event: 'octane_update_settings',
    label: 'Save settings',
    help: "Stores a timestamp as this panel's settings text.",
    needsSelection: false,
  },
];

export interface LogEntry {
  readonly event: string;
  readonly detail: string;
  readonly ok: boolean;
}

export function render(context: AmplifierContext, log: readonly LogEntry[]): string {
  const rows = TOKENS.map(([label, param]) => {
    const value = context.params[param];
    return `<dt>${label}</dt><dd>${value ? escapeHtml(value) : '<span class="merito-muted">Not passed</span>'}</dd>`;
  }).join('');
  const first = context.entityIds[0];
  const actions = ACTIONS.map((a) => {
    const disabled = a.needsSelection && !first ? ' disabled' : '';
    return `<li><button type="button" data-event="${a.id}"${disabled}>${a.label}</button><code>${a.event}</code><span class="help">${a.help}</span></li>`;
  }).join('');
  const entries = log.length
    ? `<ol class="log" reversed>${[...log]
        .reverse()
        .map(
          (e) =>
            `<li class="${e.ok ? 'ok' : 'bad'}"><code>${escapeHtml(e.event)}</code> ${escapeHtml(e.detail)}</li>`,
        )
        .join('')}</ol>`
    : '<p class="merito-muted">Events you send appear here.</p>';
  return `<h1>Events Reference</h1><h2>URL tokens</h2><dl>${rows}</dl><h2>Events to SDP</h2><ul class="actions">${actions}</ul><p class="merito-muted">Dialog events (<code>octane_set_dialog_title</code>, <code>octane_close_dialog</code>) only apply to toolbar buttons opened in a dialog.</p><h2>Log</h2>${entries}`;
}

export interface AppOptions {
  readonly root: { innerHTML: string };
  readonly window: ContextSource;
  readonly bridge: Bridge;
  /** The time used for the settings text. */
  readonly now?: () => Date;
}

export interface App {
  /** Sends the event for an action and logs it. */
  send(actionId: string): Promise<void>;
  stop(): void;
}

export function startApp({ root, window, bridge, now = () => new Date() }: AppOptions): App {
  let context!: AmplifierContext;
  const log: LogEntry[] = [];
  const show = (next?: AmplifierContext) => {
    if (next) context = next;
    root.innerHTML = render(context, log);
  };
  try {
    show(parseContext(window.location.href));
  } catch (error) {
    bridge.reportError(`Events Reference failed to start: ${String(error)}`);
    throw error;
  }
  const stop = onContextChange(show, window);
  const entityType = () => context.entityType ?? 'work_item';
  return {
    send: async (actionId) => {
      const action = ACTIONS.find((a) => a.id === actionId);
      if (!action) return;
      const first = context.entityIds[0];
      if (action.needsSelection && !first) return;
      const id = first as string;
      let detail = 'sent';
      let ok = true;
      switch (action.id) {
        case 'refresh-entity':
          bridge.refreshEntity(entityType(), context.entityIds);
          detail = `sent for ${context.entityIds.length} ${entityType()} item(s)`;
          break;
        case 'refresh-list':
          bridge.refreshList(entityType());
          break;
        case 'display-entity':
          bridge.displayEntity(entityType(), id);
          detail = `sent for ${id}`;
          break;
        case 'select-entity':
          bridge.selectEntity(entityType(), id);
          detail = `sent for ${id}`;
          break;
        case 'entity-was-added':
          bridge.entityWasAdded(entityType(), id);
          detail = `sent for ${id}`;
          break;
        case 'read-settings':
          try {
            const settings = await bridge.readSettings();
            detail = `replied: ${JSON.stringify(settings) ?? 'nothing'}`;
          } catch (error) {
            ok = false;
            detail = `no reply: ${error instanceof Error ? error.message : String(error)}`;
          }
          break;
        case 'update-settings': {
          const text = `Saved by Events Reference at ${now().toISOString()}`;
          bridge.updateSettings(text);
          detail = `sent "${text}"`;
          break;
        }
      }
      log.push({ event: action.event, detail, ok });
      show();
    },
    stop,
  };
}
