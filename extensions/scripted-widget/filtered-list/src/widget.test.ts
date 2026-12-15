import { createWidgetBridge } from '@merito-sdp-amplifiers/sdk';
import { createMockSdp } from '@merito-sdp-amplifiers/sdk/testing';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { configurationOf, settingsOf } from './settings.ts';
import { renderWidget, startWidget } from './widget.ts';

const configured = (filter?: unknown) => ({
  config: configurationOf({ subtype: 'defect', filter }),
});

describe('Filtered List widget', () => {
  beforeEach(async ({ annotate }) => {
    await annotate('us#20010', 'work_item');
  });

  const start = () => {
    const sdp = createMockSdp();
    const root = { innerHTML: '' };
    const started = startWidget({ root, bridge: createWidgetBridge(sdp.context, sdp) });
    return { sdp, root, started };
  };

  it('reads and writes the configuration shape from the help', () => {
    const config = configurationOf({ subtype: 'story', filter: { f: 1 } });
    expect(config).toEqual({
      data: { entity_type: 'work_item', subtypes: ['story'], filter: { f: 1 } },
    });
    expect(settingsOf(config)).toEqual({ subtype: 'story', filter: { f: 1 } });
    expect(settingsOf({})).toEqual({ subtype: undefined, filter: undefined });
    expect(settingsOf({ data: { subtypes: [7] } }).subtype).toBeUndefined();
    expect(configurationOf({ subtype: undefined, filter: undefined })).toEqual({
      data: { entity_type: 'work_item', subtypes: [] },
    });
  });

  it('asks to be configured on first use', async () => {
    const { sdp, root, started } = start();
    sdp.reply('octane_widget_configuration', {});
    const widget = await started;
    expect(root.innerHTML).toContain('choose what to show');
    widget.open();
    expect(sdp.messagesNamed('octane_display_entity_list')).toHaveLength(0);
    widget.stop();
  });

  it('shows all items of the subtype when there is no filter, and opens them as a list', async () => {
    const { sdp, root, started } = start();
    sdp.reply('octane_widget_configuration', configured());
    const widget = await started;
    expect(root.innerHTML).toContain('<h1>Defects</h1><p>Defects in the workspace.</p>');
    expect(sdp.messagesNamed('octane_convert_filter_to_query')).toHaveLength(0);
    widget.open();
    expect(sdp.messagesNamed('octane_display_entity_list')[0]?.data).toEqual({
      panel_id: 'panel-1',
      entity_type: 'work_item',
      subtypes: ['defect'],
      query: '',
      title: 'Filtered List: Defects',
    });
  });

  it('converts a saved filter to a query and opens the matching items', async () => {
    const { sdp, root, started } = start();
    sdp.reply('octane_widget_configuration', configured({ phase: 'new' }));
    await vi.waitFor(() =>
      expect(sdp.messagesNamed('octane_convert_filter_to_query')).toHaveLength(1),
    );
    sdp.reply('octane_filter_converted_to_query', { query: 'phase={id=1}' });
    const widget = await started;
    expect(root.innerHTML).toContain('Defects that match the filter.');
    widget.open();
    expect(sdp.messagesNamed('octane_display_entity_list')[0]?.data).toMatchObject({
      query: 'phase={id=1}',
    });
  });

  it('re-renders when SDP sends a new configuration', async () => {
    const { sdp, root, started } = start();
    sdp.reply('octane_widget_configuration', {});
    const widget = await started;
    sdp.reply('octane_widget_configuration', configured());
    await vi.waitFor(() => expect(root.innerHTML).toContain('<h1>Defects</h1>'));
    widget.stop();
  });

  it('reports a failed query conversion and shows the error', async () => {
    vi.useFakeTimers();
    try {
      const sdp = createMockSdp();
      const root = { innerHTML: '' };
      const bridge = createWidgetBridge(sdp.context, { ...sdp, timeoutMs: 5 });
      const started = startWidget({ root, bridge });
      sdp.reply('octane_widget_configuration', configured({ phase: 'new' }));
      await vi.advanceTimersByTimeAsync(5);
      await started;
      expect(root.innerHTML).toContain(
        '<p class="error">Could not load the widget: SDP did not answer',
      );
      expect(sdp.messagesNamed('octane_report_error')).toHaveLength(1);
    } finally {
      vi.useRealTimers();
    }
  });

  it('rethrows and stops when the configuration cannot be read', async () => {
    vi.useFakeTimers();
    try {
      const sdp = createMockSdp();
      const root = { innerHTML: '' };
      const started = startWidget({
        root,
        bridge: createWidgetBridge(sdp.context, { ...sdp, timeoutMs: 5 }),
      });
      const failed = expect(started).rejects.toThrow('octane_read_widget_configuration');
      await vi.advanceTimersByTimeAsync(5);
      await failed;
      sdp.reply('octane_widget_configuration', configured());
      expect(root.innerHTML).toBe('');
    } finally {
      vi.useRealTimers();
    }
  });

  it('escapes values', () => {
    expect(renderWidget({ error: '<x>' })).toBe('<p class="error">&#60;x&#62;</p>');
    expect(renderWidget({ subtype: '<y>' })).toContain('<h1>&#60;y&#62;</h1>');
  });

  it('reports failures that are not Error objects', async () => {
    const sdp = createMockSdp();
    const root = { innerHTML: '' };
    const bridge = createWidgetBridge(sdp.context, sdp);
    const failing = { ...bridge, convertFilterToQuery: () => Promise.reject('offline') };
    const started = startWidget({ root, bridge: failing });
    sdp.reply('octane_widget_configuration', configured({ phase: 'new' }));
    await started;
    expect(root.innerHTML).toContain('Could not load the widget: offline');
  });
});
