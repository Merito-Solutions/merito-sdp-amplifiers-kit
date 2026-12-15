import { createBridge } from '@merito-sdp-amplifiers/sdk';
import { createMockSdp } from '@merito-sdp-amplifiers/sdk/testing';
import { beforeEach, describe, expect, it } from 'vitest';
import { ACTIONS, render, startApp, TOKENS } from './app.ts';

function setup(entityIds: string[], entityType?: string, timeoutMs = 50) {
  const sdp = createMockSdp({ entityIds, ...(entityType ? { entityType } : {}), panelId: 'p1' });
  const root = { innerHTML: '' };
  const app = startApp({
    root,
    window: sdp.window,
    bridge: createBridge(sdp.context, { target: sdp.target, source: sdp.source, timeoutMs }),
    now: () => new Date('2026-12-14T12:00:00Z'),
  });
  return { sdp, root, app };
}

describe('Events Reference', () => {
  beforeEach(async ({ annotate }) => {
    await annotate('us#19006', 'work_item');
  });

  it('lists every URL token, marking those SDP did not pass', () => {
    const { root } = setup(['1001'], 'story');
    for (const [label] of TOKENS) expect(root.innerHTML).toContain(`<dt>${label}</dt>`);
    expect(root.innerHTML).toContain('<dt>Selected</dt><dd>1001</dd>');
    expect(root.innerHTML).toContain(
      '<dt>Sprint</dt><dd><span class="merito-muted">Not passed</span>',
    );
    expect(root.innerHTML).toContain('Events you send appear here.');
  });

  it('disables the actions that need a selection when nothing is selected', async () => {
    const { root, app, sdp } = setup([]);
    expect(root.innerHTML).toContain('data-event="display-entity" disabled');
    expect(root.innerHTML).not.toContain('data-event="refresh-list" disabled');
    await app.send('display-entity');
    await app.send('nope');
    expect(sdp.messages).toHaveLength(0);
  });

  it('sends each entity event for the selection and logs it, newest first', async () => {
    const { root, app, sdp } = setup(['1001', '1002'], 'story');
    await app.send('refresh-entity');
    await app.send('refresh-list');
    await app.send('display-entity');
    await app.send('select-entity');
    await app.send('entity-was-added');
    expect(sdp.messagesNamed('octane_refresh_entity')[0]?.data).toMatchObject({
      entity_type: 'story',
      entity_ids: ['1001', '1002'],
    });
    expect(sdp.messagesNamed('octane_refresh_list')[0]?.data).toMatchObject({
      entity_type: 'story',
    });
    expect(sdp.messagesNamed('octane_display_entity')[0]?.data).toMatchObject({
      entity_id: '1001',
    });
    expect(sdp.messagesNamed('octane_select_entity')).toHaveLength(1);
    expect(sdp.messagesNamed('octane_entity_was_added')).toHaveLength(1);
    expect(root.innerHTML).toContain('<code>octane_refresh_entity</code> sent for 2 story item(s)');
    expect(root.innerHTML.indexOf('octane_entity_was_added</code> sent')).toBeLessThan(
      root.innerHTML.indexOf('octane_refresh_list</code> sent'),
    );
  });

  it('defaults the entity type to work_item', async () => {
    const { app, sdp } = setup(['1001']);
    await app.send('refresh-list');
    expect(sdp.messagesNamed('octane_refresh_list')[0]?.data).toMatchObject({
      entity_type: 'work_item',
    });
  });

  it('reads settings and shows the reply', async () => {
    const { root, app, sdp } = setup(['1']);
    const reading = app.send('read-settings');
    sdp.replySettings({ text: 'hello' });
    await reading;
    expect(root.innerHTML).toContain('<code>octane_read_settings</code> replied:');
    expect(root.innerHTML).toContain('hello');
  });

  it('logs a settings read that gets no reply', async () => {
    const { root, app } = setup(['1']);
    await app.send('read-settings');
    expect(root.innerHTML).toContain('class="bad"><code>octane_read_settings</code> no reply:');
  });

  it('saves a timestamp as the settings text', async () => {
    const { root, app, sdp } = setup(['1']);
    await app.send('update-settings');
    expect(JSON.stringify(sdp.messagesNamed('octane_update_settings')[0]?.data)).toContain(
      'Saved by Events Reference at 2026-12-14T12:00:00.000Z',
    );
    expect(root.innerHTML).toContain('sent &#34;Saved by Events Reference');
  });

  it('follows selection changes', () => {
    const { root, sdp, app } = setup(['1']);
    sdp.select(['7', '8']);
    expect(root.innerHTML).toContain('<dt>Selected</dt><dd>7,8</dd>');
    app.stop();
  });

  it('reports a start failure to SDP', () => {
    const sdp = createMockSdp({ entityIds: ['1'] });
    const window = {
      ...sdp.window,
      location: {
        get href(): string {
          throw new Error('boom');
        },
      },
    };
    expect(() =>
      startApp({ root: { innerHTML: '' }, window, bridge: createBridge(sdp.context, sdp) }),
    ).toThrow('boom');
    expect(sdp.messagesNamed('octane_report_error')).toHaveLength(1);
  });

  it('documents every action with its event name', () => {
    const html = render({ ...createMockSdp().context }, []);
    for (const a of ACTIONS) expect(html).toContain(`<code>${a.event}</code>`);
  });
});
