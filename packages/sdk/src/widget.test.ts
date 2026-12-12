import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { parseContext } from './context.ts';
import { createMockSdp } from './testing/mock-sdp.ts';
import { createWidgetBridge } from './widget.ts';

describe('widget bridge', () => {
  beforeEach(async ({ annotate }) => {
    await annotate('us#20010', 'work_item');
  });
  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  const setup = () => {
    const sdp = createMockSdp({ panelId: 'w-1' });
    return { sdp, widget: createWidgetBridge(sdp.context, sdp) };
  };

  it('requires the panel_id SDP passes to widget pages', () => {
    expect(() => createWidgetBridge(parseContext('https://sdp.example.com/w/index.html'))).toThrow(
      'No panel_id',
    );
  });

  it('reads the configuration, sending panel_id in data', async () => {
    const { sdp, widget } = setup();
    const config = widget.readConfiguration();
    expect(sdp.messages[0]).toEqual({
      event_name: 'octane_read_widget_configuration',
      shared_space: '1001',
      workspace: '1002',
      data: { panel_id: 'w-1' },
    });
    sdp.reply('octane_settings', { text: 'not this' });
    sdp.reply('octane_widget_configuration', { config: { data: { entity_type: 'defect' } } });
    await expect(config).resolves.toEqual({ data: { entity_type: 'defect' } });
  });

  it('treats a missing configuration as empty, as on first use', async () => {
    const { sdp, widget } = setup();
    const config = widget.readConfiguration();
    sdp.reply('octane_widget_configuration', {});
    await expect(config).resolves.toEqual({});
    const again = widget.readConfiguration();
    sdp.reply('octane_widget_configuration', undefined);
    await expect(again).resolves.toEqual({});
  });

  it('rejects when SDP does not answer in time', async () => {
    vi.useFakeTimers();
    const sdp = createMockSdp();
    const widget = createWidgetBridge(sdp.context, { ...sdp, timeoutMs: 20 });
    const config = widget.readConfiguration();
    vi.advanceTimersByTime(20);
    await expect(config).rejects.toThrow(
      'did not answer octane_read_widget_configuration within 20 ms',
    );
  });

  it('saves the configuration', () => {
    const { sdp, widget } = setup();
    widget.updateConfiguration({ display: { group_by: 'phase' } });
    expect(sdp.messagesNamed('octane_update_widget_configuration')[0]?.data).toEqual({
      panel_id: 'w-1',
      config: { display: { group_by: 'phase' } },
    });
  });

  it('follows configurations SDP sends until stopped', () => {
    const { sdp, widget } = setup();
    const seen: unknown[] = [];
    const stop = widget.onConfiguration((config) => seen.push(config));
    sdp.reply('octane_widget_configuration', { config: { a: 1 } });
    sdp.reply('octane_entity_color', {});
    stop();
    sdp.reply('octane_widget_configuration', { config: { a: 2 } });
    expect(seen).toEqual([{ a: 1 }]);
  });

  it('opens the filter dialog with every documented option', async () => {
    const { sdp, widget } = setup();
    const filter = widget.showFilterDialog({
      filterId: 'main',
      entityType: 'work_item',
      subtypes: ['story'],
      restrictFields: ['phase'],
      allowCrossFilters: false,
      crossFilterFields: ['release'],
      bindToConfigProperty: 'data.filter',
    });
    expect(sdp.messagesNamed('octane_show_filter_dialog')[0]?.data).toEqual({
      panel_id: 'w-1',
      filter_id: 'main',
      entity_type: 'work_item',
      subtypes: ['story'],
      restrict_fields: ['phase'],
      allow_cross_filters: false,
      cross_filter_fields: ['release'],
      bind_to_config_property: 'data.filter',
    });
    sdp.reply('octane_filter_dialog_closed', { filter_id: 'other', filter: { wrong: true } });
    sdp.reply('octane_filter_dialog_closed', { filter_id: 'main', filter: { phase: 'new' } });
    await expect(filter).resolves.toEqual({ phase: 'new' });
  });

  it('sends only the filter options given, and accepts replies without a filter_id', async () => {
    const { sdp, widget } = setup();
    const filter = widget.showFilterDialog({ filterId: 'f', entityType: 'defect' });
    expect(sdp.messagesNamed('octane_show_filter_dialog')[0]?.data).toEqual({
      panel_id: 'w-1',
      filter_id: 'f',
      entity_type: 'defect',
    });
    sdp.reply('octane_filter_dialog_closed', undefined);
    await expect(filter).resolves.toBeUndefined();
  });

  it('converts a filter to a query', async () => {
    const { sdp, widget } = setup();
    const query = widget.convertFilterToQuery('main', { phase: 'new' }, 'defect');
    expect(sdp.messagesNamed('octane_convert_filter_to_query')[0]).toMatchObject({
      shared_space: '1001',
      workspace: '1002',
      data: { panel_id: 'w-1', filter_id: 'main', filter: { phase: 'new' }, entity_type: 'defect' },
    });
    sdp.reply('octane_filter_converted_to_query', { query: 'phase={id=1}' });
    await expect(query).resolves.toBe('phase={id=1}');
    const empty = widget.convertFilterToQuery('main', {}, 'defect');
    sdp.reply('octane_filter_converted_to_query', {});
    await expect(empty).resolves.toBe('');
  });

  it('gets entity colors in request order', async () => {
    const { sdp, widget } = setup();
    const colors = widget.getEntityColors([
      { entityType: 'metaphase', entityId: 'metaphase.work_item.new' },
      { entityType: 'metaphase', entityId: 'metaphase.work_item.done' },
    ]);
    expect(sdp.messagesNamed('octane_get_entity_color')[0]?.data).toEqual({
      panel_id: 'w-1',
      entities: [
        { entity_type: 'metaphase', entity_id: 'metaphase.work_item.new' },
        { entity_type: 'metaphase', entity_id: 'metaphase.work_item.done' },
      ],
    });
    sdp.reply('octane_entity_color', { entities: [{ color: { hex: '#1fad2dff' } }, {}] });
    await expect(colors).resolves.toEqual([{ hex: '#1fad2dff' }, { hex: undefined }]);
    const none = widget.getEntityColors([{ entityType: 'phase', entityId: '1' }]);
    sdp.reply('octane_entity_color', undefined);
    await expect(none).resolves.toEqual([{ hex: undefined }]);
  });

  it('displays an entity list with the options given', () => {
    const { sdp, widget } = setup();
    widget.displayEntityList({ entityType: 'defect', query: 'q' });
    widget.displayEntityList({
      entityType: 'work_item',
      query: 'q2',
      subtypes: ['story'],
      title: 'Open stories',
      description: 'From the widget',
      visibleColumns: ['id', 'name'],
    });
    const [plain, full] = sdp.messagesNamed('octane_display_entity_list');
    expect(plain?.data).toEqual({ panel_id: 'w-1', entity_type: 'defect', query: 'q' });
    expect(full?.data).toEqual({
      panel_id: 'w-1',
      entity_type: 'work_item',
      query: 'q2',
      subtypes: ['story'],
      title: 'Open stories',
      description: 'From the widget',
      visible_columns: ['id', 'name'],
    });
  });

  it('reports errors', () => {
    const { sdp, widget } = setup();
    widget.reportError('boom');
    expect(sdp.messagesNamed('octane_report_error')[0]?.data).toEqual({
      panel_id: 'w-1',
      message: 'boom',
    });
  });

  it('defaults to window.parent and window', async () => {
    const postMessage = vi.fn();
    const events = new EventTarget();
    vi.stubGlobal('parent', { postMessage });
    vi.stubGlobal('addEventListener', events.addEventListener.bind(events));
    vi.stubGlobal('removeEventListener', events.removeEventListener.bind(events));
    const widget = createWidgetBridge(createMockSdp().context);
    const config = widget.readConfiguration();
    expect(postMessage).toHaveBeenCalledWith(
      expect.objectContaining({ event_name: 'octane_read_widget_configuration' }),
      '*',
    );
    events.dispatchEvent(
      new MessageEvent('message', {
        data: { event_name: 'octane_widget_configuration', data: { config: { x: 1 } } },
      }),
    );
    await expect(config).resolves.toEqual({ x: 1 });
  });
});
