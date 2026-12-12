/**
 * Sends events from an Amplifier to SDP with postMessage (us#20005).
 *
 * SDP's documented message format: window.parent.postMessage({ event_name, shared_space, workspace,
 * data }, '*'). SDP ignores messages whose shared_space and workspace (and, for dialogs, dialog_id) don't
 * match the values it gave the Amplifier, so the bridge copies them from the context.
 *
 * Side panels and dialogs post to window.parent; toolbar buttons that open a new tab post to
 * window.opener.
 */
import type { AmplifierContext } from './context.ts';

/** The window SDP listens on, or a stand-in in tests. */
export interface MessageTarget {
  postMessage(message: unknown, targetOrigin: string): void;
}

/** A window to receive SDP's replies on, or a stand-in in tests. */
export interface MessageSource {
  addEventListener(type: 'message', listener: (event: { data: unknown }) => void): void;
  removeEventListener(type: 'message', listener: (event: { data: unknown }) => void): void;
}

export interface SdpMessage<Data = Record<string, unknown>> {
  readonly event_name: string;
  readonly shared_space: string | undefined;
  readonly workspace: string | undefined;
  readonly data: Data;
}

/** Where settings are stored: for the whole application, or for the current module. */
export type SettingsContext = 'application' | 'module';

/** The windows SDP may be reached through: the page's parent frame, or the tab that opened it. */
export interface HostWindow {
  readonly parent?: MessageTarget | null;
  readonly opener?: MessageTarget | null;
}

/**
 * Picks the window SDP listens on (us#19012). A toolbar button without a dialog opens its page in a new
 * tab, so SDP is window.opener; side panels and dialogs run in a frame, so SDP is window.parent. A page
 * with a dialog_id is always in a dialog, even if it has an opener.
 */
export function sdpWindow(
  context: AmplifierContext,
  host: HostWindow = globalThis as unknown as HostWindow,
): MessageTarget {
  const target = (context.dialogId === undefined && host.opener) || host.parent;
  if (!target) {
    throw new Error('No SDP window: the page has neither a parent frame nor an opener');
  }
  return target;
}

export interface BridgeOptions {
  /** Defaults to sdpWindow(context): window.opener for new-tab toolbar buttons, else window.parent. */
  readonly target?: MessageTarget;
  /** Where SDP's replies arrive. Defaults to window. */
  readonly source?: MessageSource;
  /** OpenText's documentation uses '*'. Pass the SDP origin to restrict delivery. */
  readonly targetOrigin?: string;
  /** How long readSettings waits for SDP's reply, in milliseconds. Defaults to 10 seconds. */
  readonly timeoutMs?: number;
}

export interface Bridge {
  /** Reloads the given entities wherever SDP shows them. */
  refreshEntity(entityType: string, entityIds: readonly string[]): void;
  /** Reloads the current list or grid. */
  refreshList(entityType: string): void;
  /** Opens an entity's details. */
  displayEntity(entityType: string, entityId: string): void;
  /** Selects an entity in the current list. */
  selectEntity(entityType: string, entityId: string): void;
  /** Tells SDP an entity was created, so it can show it. */
  entityWasAdded(entityType: string, entityId: string): void;
  /** Adds an entry to SDP's error log. */
  reportError(message: string): void;
  /** Reads the settings text SDP stores for this panel. */
  readSettings(context?: SettingsContext): Promise<unknown>;
  /** Stores settings text for this panel. */
  updateSettings(text: string, context?: SettingsContext): void;
  /** Sets the title of the dialog the Amplifier runs in. */
  setDialogTitle(title: string): void;
  /** Closes the dialog, optionally refreshing the grid or details view. */
  closeDialog(refresh?: boolean): void;
}

export function createBridge(context: AmplifierContext, options: BridgeOptions = {}): Bridge {
  const target = options.target ?? sdpWindow(context);
  const source = options.source ?? (globalThis as unknown as MessageSource);
  const targetOrigin = options.targetOrigin ?? '*';
  const timeoutMs = options.timeoutMs ?? 10_000;
  const panelId = context.panelId ?? context.dialogId;

  const send = (eventName: string, data: Record<string, unknown>): void => {
    const message: SdpMessage = {
      event_name: eventName,
      shared_space: context.sharedSpace,
      workspace: context.workspace,
      data,
    };
    target.postMessage(message, targetOrigin);
  };

  return {
    refreshEntity: (entityType, entityIds) =>
      send('octane_refresh_entity', { entity_type: entityType, entity_ids: [...entityIds] }),
    refreshList: (entityType) => send('octane_refresh_list', { entity_type: entityType }),
    displayEntity: (entityType, entityId) =>
      send('octane_display_entity', { entity_type: entityType, entity_id: entityId }),
    // OpenText's help shows entity_id; its examples send entity_ids. Send both until the F2 spike
    // confirms which SDP reads.
    selectEntity: (entityType, entityId) =>
      send('octane_select_entity', {
        entity_type: entityType,
        entity_id: entityId,
        entity_ids: [entityId],
      }),
    entityWasAdded: (entityType, entityId) =>
      send('octane_entity_was_added', { entity_type: entityType, entity_id: entityId }),
    // The payload isn't documented; { message } is our assumption, to confirm in the F2 spike.
    reportError: (message) => send('octane_report_error', { message }),
    readSettings: (settingsContext = 'module') =>
      new Promise((resolve, reject) => {
        const listener = (event: { data: unknown }) => {
          const reply = event.data as Partial<SdpMessage<unknown>> | null;
          if (reply?.event_name === 'octane_settings') {
            cleanup();
            resolve(reply.data);
          }
        };
        const timer = setTimeout(() => {
          cleanup();
          reject(new Error(`SDP did not answer octane_read_settings within ${timeoutMs} ms`));
        }, timeoutMs);
        const cleanup = () => {
          clearTimeout(timer);
          source.removeEventListener('message', listener);
        };
        source.addEventListener('message', listener);
        send('octane_read_settings', { context: settingsContext, panel_id: panelId });
      }),
    updateSettings: (text, settingsContext = 'module') =>
      send('octane_update_settings', {
        context: settingsContext,
        panel_id: panelId,
        settings: { text },
      }),
    setDialogTitle: (title) =>
      send('octane_set_dialog_title', { dialog_id: context.dialogId, title }),
    closeDialog: (refresh = false) =>
      send('octane_close_dialog', { dialog_id: context.dialogId, refresh }),
  };
}
