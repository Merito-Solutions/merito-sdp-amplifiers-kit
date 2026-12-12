import type { WidgetBridge } from '@merito-sdp-amplifiers/sdk';
import {
  configurationOf,
  escapeHtml,
  FILTER_ID,
  SUBTYPES,
  settingsOf,
  type WidgetSettings,
} from './settings.ts';

/** Renders the configuration page: a subtype choice and a button for SDP's filter dialog. */
export function renderConfiguration(settings: WidgetSettings): string {
  const options = SUBTYPES.map(
    ([value, label]) =>
      `<option value="${value}"${value === settings.subtype ? ' selected' : ''}>${escapeHtml(label)}</option>`,
  ).join('');
  const choose = settings.subtype ? '' : '<option value="" selected>Choose…</option>';
  const filter = settings.filter === undefined ? 'None' : 'Set';
  const button = settings.subtype
    ? '<button id="filter" type="button">Choose filter…</button>'
    : '';
  return `<label>Show <select id="subtype">${choose}${options}</select></label><p>Filter: ${filter}</p>${button}`;
}

export interface ConfigurationOptions {
  readonly root: { innerHTML: string };
  readonly bridge: WidgetBridge;
}

export interface ConfigurationPage {
  /** Saves a new subtype. A filter for the old subtype no longer applies, so it is cleared. */
  chooseSubtype(subtype: string): void;
  /** Opens SDP's filter dialog and saves the filter the user chooses. */
  chooseFilter(): Promise<void>;
}

/** Reads the saved configuration and renders the configuration page. */
export async function startConfiguration({
  root,
  bridge,
}: ConfigurationOptions): Promise<ConfigurationPage> {
  let settings = settingsOf(await bridge.readConfiguration());
  const save = (next: WidgetSettings) => {
    settings = next;
    bridge.updateConfiguration(configurationOf(settings));
    root.innerHTML = renderConfiguration(settings);
  };
  root.innerHTML = renderConfiguration(settings);

  return {
    chooseSubtype: (subtype) => save({ subtype, filter: undefined }),
    async chooseFilter() {
      if (!settings.subtype) return;
      const filter = await bridge.showFilterDialog({
        filterId: FILTER_ID,
        entityType: 'work_item',
        subtypes: [settings.subtype],
        bindToConfigProperty: 'data.filter',
      });
      if (filter !== undefined) save({ ...settings, filter });
    },
  };
}
