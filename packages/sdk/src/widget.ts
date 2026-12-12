/**
 * Messages between a scripted widget and its SDP dashboard (us#20010), as documented in the Core SDP
 * 26.4 help for custom widgets.
 *
 * SDP passes the widget's panel_id as a URL parameter, and every message must carry it in `data`. The
 * help doesn't say whether replies echo panel_id or filter_id, so each request resolves on the first
 * reply of its type (a reply that does carry a different filter_id is ignored). Avoid sending two
 * requests of the same type at once.
 */
import { type BridgeOptions, type MessageSource, type SdpMessage, sdpWindow } from './bridge.ts';
import type { AmplifierContext } from './context.ts';
import { awaitReply } from './reply.ts';

/** A widget's saved configuration. The help suggests `data` and `display` sections. */
export type WidgetConfiguration = Record<string, unknown>;

export interface FilterDialogOptions {
  /** Identifies the filter, so a widget can have several. */
  readonly filterId: string;
  readonly entityType: string;
  readonly subtypes?: readonly string[];
  readonly restrictFields?: readonly string[];
  readonly allowCrossFilters?: boolean;
  readonly crossFilterFields?: readonly string[];
  /** Where SDP stores the chosen filter in the configuration, such as 'data.filter'. */
  readonly bindToConfigProperty?: string;
}

export interface EntityListOptions {
  readonly entityType: string;
  /** A REST query, such as one from convertFilterToQuery. */
  readonly query: string;
  readonly subtypes?: readonly string[];
  readonly title?: string;
  readonly description?: string;
  readonly visibleColumns?: readonly string[];
}

export interface EntityRef {
  readonly entityType: string;
  readonly entityId: string;
}

export interface EntityColor {
  /** The color as #rrggbbaa, or undefined if SDP sent none for the entity. */
  readonly hex: string | undefined;
}

export interface WidgetBridge {
  /** Reads this widget's saved configuration. Empty on first use. */
  readConfiguration(): Promise<WidgetConfiguration>;
  /** Saves the whole configuration. SDP keeps the latest value, per user and widget. */
  updateConfiguration(config: WidgetConfiguration): void;
  /** Calls listener with every configuration SDP sends. Returns a function that stops listening. */
  onConfiguration(listener: (config: WidgetConfiguration) => void): () => void;
  /** Opens SDP's filter dialog and resolves with the filter the user chose. */
  showFilterDialog(options: FilterDialogOptions): Promise<unknown>;
  /** Converts a filter from the filter dialog into a REST query string. */
  convertFilterToQuery(filterId: string, filter: unknown, entityType: string): Promise<string>;
  /** Gets SDP's colors for entities such as phases, in the same order. */
  getEntityColors(entities: readonly EntityRef[]): Promise<EntityColor[]>;
  /** Opens a list of the entities that match a query, for example to drill down from a chart. */
  displayEntityList(options: EntityListOptions): void;
  /** Adds an entry to SDP's error log. The payload isn't documented; { message } is our assumption. */
  reportError(message: string): void;
}

const configOf = (data: unknown): WidgetConfiguration =>
  ((data as { config?: WidgetConfiguration } | undefined)?.config ?? {}) as WidgetConfiguration;

/** Creates the bridge for a widget page. Throws if SDP didn't pass panel_id. */
export function createWidgetBridge(
  context: AmplifierContext,
  options: BridgeOptions = {},
): WidgetBridge {
  const panelId = context.panelId;
  if (panelId === undefined) {
    throw new Error('No panel_id in the widget URL: SDP passes it to widget pages');
  }
  const target = options.target ?? sdpWindow(context);
  const source = options.source ?? (globalThis as unknown as MessageSource);
  const targetOrigin = options.targetOrigin ?? '*';
  const timeoutMs = options.timeoutMs ?? 10_000;

  const send = (eventName: string, data: Record<string, unknown>): void => {
    const message: SdpMessage = {
      event_name: eventName,
      shared_space: context.sharedSpace,
      workspace: context.workspace,
      data: { panel_id: panelId, ...data },
    };
    target.postMessage(message, targetOrigin);
  };
  const ask = <Data>(
    request: string,
    data: Record<string, unknown>,
    reply: string,
    accept?: (data: unknown) => boolean,
  ) => awaitReply<Data>(source, reply, timeoutMs, () => send(request, data), request, accept);
  const sameFilter = (filterId: string) => (data: unknown) => {
    const echoed = (data as { filter_id?: unknown } | undefined)?.filter_id;
    return echoed === undefined || echoed === filterId;
  };

  return {
    readConfiguration: () =>
      ask('octane_read_widget_configuration', {}, 'octane_widget_configuration').then(configOf),
    updateConfiguration: (config) => send('octane_update_widget_configuration', { config }),
    onConfiguration: (listener) => {
      const handler = (event: { data: unknown }) => {
        const message = event.data as Partial<SdpMessage<unknown>> | null;
        if (message?.event_name === 'octane_widget_configuration') listener(configOf(message.data));
      };
      source.addEventListener('message', handler);
      return () => source.removeEventListener('message', handler);
    },
    showFilterDialog: (o) =>
      ask<{ filter?: unknown }>(
        'octane_show_filter_dialog',
        {
          filter_id: o.filterId,
          entity_type: o.entityType,
          ...(o.subtypes && { subtypes: [...o.subtypes] }),
          ...(o.restrictFields && { restrict_fields: [...o.restrictFields] }),
          ...(o.allowCrossFilters !== undefined && { allow_cross_filters: o.allowCrossFilters }),
          ...(o.crossFilterFields && { cross_filter_fields: [...o.crossFilterFields] }),
          ...(o.bindToConfigProperty && { bind_to_config_property: o.bindToConfigProperty }),
        },
        'octane_filter_dialog_closed',
        sameFilter(o.filterId),
      ).then((data) => data?.filter),
    convertFilterToQuery: (filterId, filter, entityType) =>
      ask<{ query?: unknown }>(
        'octane_convert_filter_to_query',
        { filter_id: filterId, filter, entity_type: entityType },
        'octane_filter_converted_to_query',
        sameFilter(filterId),
      ).then((data) => String(data?.query ?? '')),
    getEntityColors: (entities) =>
      ask<{ entities?: { color?: { hex?: string } }[] }>(
        'octane_get_entity_color',
        { entities: entities.map((e) => ({ entity_type: e.entityType, entity_id: e.entityId })) },
        'octane_entity_color',
      ).then((data) => entities.map((_, i) => ({ hex: data?.entities?.[i]?.color?.hex }))),
    displayEntityList: (o) =>
      send('octane_display_entity_list', {
        entity_type: o.entityType,
        query: o.query,
        ...(o.subtypes && { subtypes: [...o.subtypes] }),
        ...(o.title !== undefined && { title: o.title }),
        ...(o.description !== undefined && { description: o.description }),
        ...(o.visibleColumns && { visible_columns: [...o.visibleColumns] }),
      }),
    reportError: (message) => send('octane_report_error', { message }),
  };
}
