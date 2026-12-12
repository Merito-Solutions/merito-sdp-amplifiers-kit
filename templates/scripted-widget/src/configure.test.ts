import { createWidgetBridge } from '@merito-sdp-amplifiers/sdk';
import { createMockSdp } from '@merito-sdp-amplifiers/sdk/testing';
import { beforeEach, describe, expect, it } from 'vitest';
import { renderConfiguration, startConfiguration } from './configure.ts';
import { configurationOf } from './settings.ts';

describe('__TITLE__ configuration page', () => {
  beforeEach(async ({ annotate }) => {
    await annotate('__WORK_ITEM__', 'work_item');
  });

  const start = async (config: unknown) => {
    const sdp = createMockSdp();
    const root = { innerHTML: '' };
    const started = startConfiguration({ root, bridge: createWidgetBridge(sdp.context, sdp) });
    sdp.reply('octane_widget_configuration', { config });
    return { sdp, root, page: await started };
  };

  it('asks for a subtype on first use, without a filter button', async () => {
    const { root } = await start({});
    expect(root.innerHTML).toContain('<option value="" selected>Choose…</option>');
    expect(root.innerHTML).toContain('Filter: None');
    expect(root.innerHTML).not.toContain('id="filter"');
  });

  it('shows the saved subtype and filter', () => {
    const html = renderConfiguration({ subtype: 'feature', filter: {} });
    expect(html).toContain('<option value="feature" selected>Features</option>');
    expect(html).toContain('Filter: Set');
    expect(html).toContain('id="filter"');
  });

  it('saves a new subtype and clears the old filter', async () => {
    const { sdp, root, page } = await start(
      configurationOf({ subtype: 'story', filter: { f: 1 } }),
    );
    page.chooseSubtype('defect');
    expect(sdp.messagesNamed('octane_update_widget_configuration')[0]?.data).toEqual({
      panel_id: 'panel-1',
      config: { data: { entity_type: 'work_item', subtypes: ['defect'] } },
    });
    expect(root.innerHTML).toContain('<option value="defect" selected>');
  });

  it('opens the filter dialog and saves the chosen filter', async () => {
    const { sdp, root, page } = await start(
      configurationOf({ subtype: 'story', filter: undefined }),
    );
    const chosen = page.chooseFilter();
    expect(sdp.messagesNamed('octane_show_filter_dialog')[0]?.data).toEqual({
      panel_id: 'panel-1',
      filter_id: 'main',
      entity_type: 'work_item',
      subtypes: ['story'],
      bind_to_config_property: 'data.filter',
    });
    sdp.reply('octane_filter_dialog_closed', { filter: { phase: 'new' } });
    await chosen;
    expect(sdp.messagesNamed('octane_update_widget_configuration')[0]?.data).toMatchObject({
      config: { data: { subtypes: ['story'], filter: { phase: 'new' } } },
    });
    expect(root.innerHTML).toContain('Filter: Set');
  });

  it('saves nothing when the filter dialog is cancelled or no subtype is chosen', async () => {
    const { sdp, page } = await start(configurationOf({ subtype: 'story', filter: undefined }));
    const cancelled = page.chooseFilter();
    sdp.reply('octane_filter_dialog_closed', {});
    await cancelled;
    const empty = await start({});
    await empty.page.chooseFilter();
    expect(empty.sdp.messagesNamed('octane_show_filter_dialog')).toHaveLength(0);
    expect(sdp.messagesNamed('octane_update_widget_configuration')).toHaveLength(0);
  });
});
