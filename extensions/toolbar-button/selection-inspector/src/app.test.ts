import { createBridge, parseContext } from '@merito-sdp-amplifiers/sdk';
import { createMockSdp } from '@merito-sdp-amplifiers/sdk/testing';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { describeSelection, render, startApp } from './app.ts';

describe('Selection Inspector', () => {
  beforeEach(async ({ annotate }) => {
    await annotate('us#19012', 'work_item');
  });

  it('describes the selection the button acts on', () => {
    expect(
      describeSelection(createMockSdp({ entityIds: ['1', '2'], entityType: 'story' }).context),
    ).toBe('2 selected story item(s)');
    expect(describeSelection(createMockSdp().context)).toBe('Nothing selected');
    expect(describeSelection(createMockSdp({ allSelected: true }).context)).toBe(
      'All work_item items in the list',
    );
  });

  it('falls back when SDP leaves tokens out', () => {
    const context = parseContext('https://sdp.example.com/b/index.html#entity_ids=5');
    expect(describeSelection(context)).toBe('1 selected work_item item(s)');
    expect(describeSelection(parseContext('https://sdp.example.com/b/#all_selected=true'))).toBe(
      'All work_item items in the list',
    );
    expect(render(context)).toContain('<dt>Workspace</dt><dd>Not provided</dd>');
  });

  it('renders the tokens SDP passes in and escapes values', () => {
    const sdp = createMockSdp({ entityIds: ['1001'], userLogin: '<b>x</b>' });
    const html = render(sdp.context);
    expect(html).toContain('<dt>IDs</dt><dd>1001</dd>');
    expect(html).toContain('<dt>Opened in</dt><dd>A new tab</dd>');
    expect(html).toContain('&#60;b&#62;x&#60;/b&#62;');
    expect(html).toContain('<button id="done"');
  });

  it('in a dialog, sets the title and closes with a refresh', () => {
    const sdp = createMockSdp({ entityIds: ['7'], entityType: 'story', dialogId: 'd-1' });
    const root = { innerHTML: '' };
    const closeTab = vi.fn();
    const app = startApp({ root, url: sdp.url, bridge: createBridge(sdp.context, sdp), closeTab });
    expect(root.innerHTML).toContain('<dd>A dialog</dd>');
    expect(sdp.messagesNamed('octane_set_dialog_title')[0]?.data).toEqual({
      dialog_id: 'd-1',
      title: 'Selection Inspector: 1 selected story item(s)',
    });
    app.finish();
    expect(sdp.messagesNamed('octane_close_dialog')[0]?.data).toEqual({
      dialog_id: 'd-1',
      refresh: true,
    });
    expect(closeTab).not.toHaveBeenCalled();
  });

  it('in a new tab, refreshes the selected entities and closes the tab', () => {
    const sdp = createMockSdp({ entityIds: ['7', '8'], entityType: 'story' });
    const closeTab = vi.fn();
    const bridge = createBridge(sdp.context, sdp);
    startApp({ root: { innerHTML: '' }, url: sdp.url, bridge, closeTab }).finish();
    expect(sdp.messagesNamed('octane_set_dialog_title')).toHaveLength(0);
    expect(sdp.messagesNamed('octane_refresh_entity')[0]?.data).toEqual({
      entity_type: 'story',
      entity_ids: ['7', '8'],
    });
    expect(closeTab).toHaveBeenCalledOnce();
  });

  it('in a new tab with nothing selected, only closes the tab', () => {
    const sdp = createMockSdp();
    const closeTab = vi.fn();
    startApp({
      root: { innerHTML: '' },
      url: sdp.url,
      bridge: createBridge(sdp.context, sdp),
      closeTab,
    }).finish();
    expect(sdp.messages).toHaveLength(0);
    expect(closeTab).toHaveBeenCalledOnce();
  });

  it('reports start-up errors to SDP', () => {
    const sdp = createMockSdp();
    const options = { root: { innerHTML: '' }, url: 'not a url', closeTab: vi.fn() };
    expect(() => startApp({ ...options, bridge: createBridge(sdp.context, sdp) })).toThrow();
    expect(sdp.messagesNamed('octane_report_error')).toHaveLength(1);
  });
});
