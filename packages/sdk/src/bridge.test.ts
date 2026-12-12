import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createBridge, type MessageSource, type MessageTarget, sdpWindow } from './bridge.ts';
import { parseContext } from './context.ts';

const context = parseContext(
  'https://sdp.example.com/b/index.html?shared_space=1001&workspace=2002&panel_id=p-7&dialog_id=d-9',
);

/** A stand-in for the SDP parent window that records what the Amplifier posts. */
function mockParent() {
  const posted: { message: Record<string, unknown>; origin: string }[] = [];
  const target: MessageTarget = {
    postMessage: (message, origin) =>
      posted.push({ message: message as Record<string, unknown>, origin }),
  };
  const events = new EventTarget();
  const source: MessageSource = {
    addEventListener: (type, listener) =>
      events.addEventListener(type, (event) => listener(event as MessageEvent)),
    removeEventListener: vi.fn(),
  };
  const reply = (data: unknown) => events.dispatchEvent(new MessageEvent('message', { data }));
  return { posted, target, source, reply };
}

const envelope = { shared_space: '1001', workspace: '2002' };

describe('postMessage bridge', () => {
  beforeEach(async ({ annotate }) => {
    await annotate('us#20005', 'work_item');
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  it.each([
    [
      'refreshEntity',
      'octane_refresh_entity',
      (b: ReturnType<typeof createBridge>) => b.refreshEntity('work_item', ['1003', '4005']),
      { entity_type: 'work_item', entity_ids: ['1003', '4005'] },
    ],
    [
      'refreshList',
      'octane_refresh_list',
      (b: ReturnType<typeof createBridge>) => b.refreshList('work_item'),
      { entity_type: 'work_item' },
    ],
    [
      'displayEntity',
      'octane_display_entity',
      (b: ReturnType<typeof createBridge>) => b.displayEntity('work_item', '1050'),
      { entity_type: 'work_item', entity_id: '1050' },
    ],
    [
      'selectEntity',
      'octane_select_entity',
      (b: ReturnType<typeof createBridge>) => b.selectEntity('work_item', '1050'),
      { entity_type: 'work_item', entity_id: '1050', entity_ids: ['1050'] },
    ],
    [
      'entityWasAdded',
      'octane_entity_was_added',
      (b: ReturnType<typeof createBridge>) => b.entityWasAdded('defect', '1050'),
      { entity_type: 'defect', entity_id: '1050' },
    ],
    [
      'reportError',
      'octane_report_error',
      (b: ReturnType<typeof createBridge>) => b.reportError('Could not load story'),
      { message: 'Could not load story' },
    ],
    [
      'updateSettings',
      'octane_update_settings',
      (b: ReturnType<typeof createBridge>) => b.updateSettings('{"a":1}', 'application'),
      { context: 'application', panel_id: 'p-7', settings: { text: '{"a":1}' } },
    ],
    [
      'setDialogTitle',
      'octane_set_dialog_title',
      (b: ReturnType<typeof createBridge>) => b.setDialogTitle('Pick a release'),
      { dialog_id: 'd-9', title: 'Pick a release' },
    ],
    [
      'closeDialog',
      'octane_close_dialog',
      (b: ReturnType<typeof createBridge>) => b.closeDialog(true),
      { dialog_id: 'd-9', refresh: true },
    ],
  ])('%s sends %s with the right payload', (_name, eventName, call, data) => {
    const parent = mockParent();
    call(createBridge(context, { target: parent.target, source: parent.source }));
    expect(parent.posted).toEqual([
      { message: { event_name: eventName, ...envelope, data }, origin: '*' },
    ]);
  });

  it('uses defaults: module settings and no dialog refresh', () => {
    const parent = mockParent();
    const bridge = createBridge(context, { target: parent.target, source: parent.source });
    bridge.updateSettings('x');
    bridge.closeDialog();
    expect(parent.posted.map((p) => p.message.data)).toEqual([
      { context: 'module', panel_id: 'p-7', settings: { text: 'x' } },
      { dialog_id: 'd-9', refresh: false },
    ]);
  });

  it('falls back to the dialog ID when there is no panel ID', () => {
    const parent = mockParent();
    const dialogOnly = parseContext('https://x.example/?shared_space=1&workspace=2&dialog_id=d-1');
    createBridge(dialogOnly, { target: parent.target, source: parent.source }).updateSettings('x');
    expect(parent.posted[0]?.message.data).toMatchObject({ panel_id: 'd-1' });
  });

  it('posts to a restricted origin when one is given', () => {
    const parent = mockParent();
    createBridge(context, {
      target: parent.target,
      source: parent.source,
      targetOrigin: 'https://sdp.example.com',
    }).refreshList('defect');
    expect(parent.posted[0]?.origin).toBe('https://sdp.example.com');
  });

  it('readSettings resolves with the octane_settings reply and ignores other messages', async () => {
    const parent = mockParent();
    const bridge = createBridge(context, { target: parent.target, source: parent.source });
    const settings = bridge.readSettings('application');
    expect(parent.posted[0]?.message).toEqual({
      event_name: 'octane_read_settings',
      ...envelope,
      data: { context: 'application', panel_id: 'p-7' },
    });
    parent.reply(null);
    parent.reply({ event_name: 'something_else', data: 'nope' });
    parent.reply({ event_name: 'octane_settings', data: { text: 'saved' } });
    await expect(settings).resolves.toEqual({ text: 'saved' });
    expect(parent.source.removeEventListener).toHaveBeenCalledOnce();
  });

  it('readSettings rejects when SDP does not answer in time', async () => {
    vi.useFakeTimers();
    const parent = mockParent();
    const bridge = createBridge(context, {
      target: parent.target,
      source: parent.source,
      timeoutMs: 50,
    });
    const settings = bridge.readSettings();
    vi.advanceTimersByTime(50);
    await expect(settings).rejects.toThrow('did not answer octane_read_settings within 50 ms');
  });

  it('defaults to window.parent and window', () => {
    const postMessage = vi.fn();
    vi.stubGlobal('parent', { postMessage });
    try {
      createBridge(context).refreshList('defect');
      expect(postMessage).toHaveBeenCalledWith(
        { event_name: 'octane_refresh_list', ...envelope, data: { entity_type: 'defect' } },
        '*',
      );
    } finally {
      vi.unstubAllGlobals();
    }
  });
});

describe('SDP window', () => {
  beforeEach(async ({ annotate }) => {
    await annotate('us#19012', 'work_item');
  });

  const tab = parseContext('https://sdp.example.com/b/index.html?shared_space=1001&workspace=2002');
  const opener: MessageTarget = { postMessage: vi.fn() };
  const parent: MessageTarget = { postMessage: vi.fn() };

  it('uses window.opener when a toolbar button opens a new tab', () => {
    expect(sdpWindow(tab, { opener, parent })).toBe(opener);
  });

  it('uses window.parent in a dialog, even with an opener', () => {
    expect(sdpWindow(context, { opener, parent })).toBe(parent);
  });

  it('uses window.parent in a side panel', () => {
    expect(sdpWindow(tab, { opener: null, parent })).toBe(parent);
  });

  it('throws when there is no window to post to', () => {
    expect(() => sdpWindow(tab, {})).toThrow('No SDP window');
  });

  it('is the bridge default, so new-tab buttons post to the opener', () => {
    const postMessage = vi.fn();
    vi.stubGlobal('opener', { postMessage });
    try {
      createBridge(tab).refreshList('defect');
      expect(postMessage).toHaveBeenCalledWith(
        { event_name: 'octane_refresh_list', ...envelope, data: { entity_type: 'defect' } },
        '*',
      );
    } finally {
      vi.unstubAllGlobals();
    }
  });
});
