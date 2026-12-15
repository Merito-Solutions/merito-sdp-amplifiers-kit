import type { WidgetConfiguration } from '@merito-sdp-amplifiers/sdk';

/** The work item subtypes the widget can show, with their labels. */
export const SUBTYPES = [
  ['story', 'Stories'],
  ['defect', 'Defects'],
  ['feature', 'Features'],
] as const;

export interface WidgetSettings {
  /** A work item subtype, or undefined until the widget is configured. */
  readonly subtype: string | undefined;
  /** The filter chosen in SDP's filter dialog, if any. */
  readonly filter: unknown;
}

/** Reads the settings from a saved configuration shaped like the help's example: { data: { ... } }. */
export function settingsOf(config: WidgetConfiguration): WidgetSettings {
  const data = (config.data ?? {}) as { subtypes?: unknown; filter?: unknown };
  const [subtype] = Array.isArray(data.subtypes) ? data.subtypes : [];
  return { subtype: typeof subtype === 'string' ? subtype : undefined, filter: data.filter };
}

/** Builds the configuration to save for these settings. */
export function configurationOf(settings: WidgetSettings): WidgetConfiguration {
  return {
    data: {
      entity_type: 'work_item',
      subtypes: settings.subtype ? [settings.subtype] : [],
      ...(settings.filter !== undefined && { filter: settings.filter }),
    },
  };
}

export const labelOf = (subtype: string) =>
  SUBTYPES.find(([value]) => value === subtype)?.[1] ?? subtype;

export const escapeHtml = (value: string) =>
  value.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

/** The filter dialog and query conversion use this ID for the widget's one filter. */
export const FILTER_ID = 'main';
