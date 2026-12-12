import { createBridge, parseContext, restClientFromContext } from '@merito-sdp-amplifiers/sdk';
import { createMockSdp, type MockSdpOptions } from '@merito-sdp-amplifiers/sdk/testing';
import { beforeEach, describe, expect, it } from 'vitest';
import { render, runAction, selectedId, type ViewState } from './app.ts';
import { createChecks } from './checks.ts';

function setup(options: MockSdpOptions = { entityIds: ['1001'] }) {
  const sdp = createMockSdp(options);
  const checks = createChecks({
    api: restClientFromContext(sdp.context, { fetch: sdp.fetch }),
    bridge: createBridge(sdp.context, sdp),
    fetch: sdp.fetch,
  });
  const state: ViewState = { context: sdp.context, results: [] };
  return { sdp, checks, state };
}

const story = { id: '1001', name: 'Login works', subtype: 'story' };

describe('Setup Check', () => {
  beforeEach(async ({ annotate }) => {
    await annotate('us#21004', 'work_item');
  });

  it('shows the tokens and asks for a single selection', () => {
    const none = render(setup({}).state);
    expect(none).toContain('<dt>Selected</dt><dd>None</dd>');
    expect(none).toContain('<dt>XSRF token</dt><dd>Received</dd>');
    expect(none).toContain('Select one work item');
    expect(selectedId(setup({ entityIds: ['1', '2'] }).state.context)).toBeUndefined();

    const bare = render({ context: parseContext('https://x.example/'), results: [] });
    expect(bare).toContain('<dt>XSRF token</dt><dd>Not provided</dd>');
  });

  it('reads the selected work item', async () => {
    const { sdp, checks, state } = setup();
    expect(render(state)).toContain('data-action="read"');
    sdp.respond('GET', 'work_items/1001', story);

    const next = await runAction('read', state, checks, '');
    expect(next.story).toEqual(story);
    expect(next.results).toEqual([{ check: 'Read (GET)', ok: true, detail: 'Read story 1001' }]);
    expect(sdp.requests[0]?.headers).not.toHaveProperty('XSRF-HEADER');
    expect(render(next)).toContain('value="Login works"');
    expect(render(next)).toContain('<li class="pass">');
  });

  it('reports a failed read', async () => {
    const { checks, state } = setup();
    const next = await runAction('read', state, checks, '');
    expect(next.story).toBeUndefined();
    expect(next.results[0]).toMatchObject({ ok: false, detail: 'HTTP 404 (mock.no_route)' });
    expect(render(next)).toContain('<li class="fail">');
  });

  it('reports errors without an SDP error code and escapes names', async () => {
    const { state } = setup();
    const failing = setup();
    failing.sdp.respond('GET', 'work_items/1001', '', 500);
    const read = await runAction('read', failing.state, failing.checks, '');
    expect(read.results[0]?.detail).toBe('HTTP 500');
    const html = render({ ...state, story: { id: '1001', name: '<i>"x"</i>' } });
    expect(html).toContain('&#60;i&#62;&#34;x&#34;&#60;/i&#62;');
  });

  it('labels a work item without a subtype', async () => {
    const { sdp, checks, state } = setup();
    sdp.respond('GET', 'work_items/1001', { id: '1001', name: 'x' });
    const next = await runAction('read', state, checks, '');
    expect(next.results[0]?.detail).toBe('Read work item 1001');
  });

  it('writes with XSRF and asks SDP to refresh', async () => {
    const { sdp, checks, state } = setup();
    sdp.respond('PUT', 'work_items/1001', { id: '1001' });
    const next = await runAction('write', { ...state, story }, checks, 'Login works fast');

    expect(sdp.requests[0]).toMatchObject({
      method: 'PUT',
      path: 'work_items/1001',
      body: { name: 'Login works fast' },
      headers: { 'XSRF-HEADER': 'test-xsrf-token' },
    });
    expect(sdp.messagesNamed('octane_refresh_entity')[0]?.data).toEqual({
      entity_type: 'work_item',
      entity_ids: ['1001'],
    });
    expect(next.story?.name).toBe('Login works fast');
    expect(next.results[0]?.ok).toBe(true);
  });

  it('reports a failed write and keeps the old name', async () => {
    const { sdp, checks, state } = setup();
    sdp.respond('PUT', 'work_items/1001', { error_code: 'x', description: 'no' }, 403);
    const next = await runAction('write', { ...state, story }, checks, 'New');
    expect(next.results[0]).toMatchObject({ ok: false, detail: 'HTTP 403 (x)' });
    expect(next.story?.name).toBe('Login works');
    expect(sdp.messagesNamed('octane_refresh_entity')).toHaveLength(0);
  });

  it('expects SDP to reject a write without XSRF', async () => {
    const { sdp, checks, state } = setup();
    sdp.respond('PUT', 'work_items/1001', { description: 'Missing XSRF' }, 401);
    const next = await runAction('write-without-xsrf', { ...state, story }, checks, '');
    expect(sdp.requests[0]?.headers).not.toHaveProperty('XSRF-HEADER');
    expect(sdp.requests[0]?.body).toEqual({ name: 'Login works' });
    expect(next.results[0]).toEqual({
      check: 'Write without XSRF (PUT)',
      ok: true,
      detail: 'Rejected as expected (HTTP 401)',
    });
  });

  it('fails the check if SDP accepts a write without XSRF', async () => {
    const { sdp, checks, state } = setup();
    sdp.respond('PUT', 'work_items/1001', { id: '1001' });
    const next = await runAction('write-without-xsrf', { ...state, story }, checks, '');
    expect(next.results[0]).toMatchObject({
      ok: false,
      detail: 'SDP accepted the write (HTTP 200)',
    });
  });

  it('reports network errors', async () => {
    const { sdp } = setup();
    const failing = async () => {
      throw new Error('offline');
    };
    const checks = createChecks({
      api: restClientFromContext(sdp.context, { fetch: failing }),
      bridge: createBridge(sdp.context, sdp),
      fetch: failing,
    });
    expect((await checks.writeWithoutXsrf(story)).detail).toBe('offline');
    expect((await checks.write('1001', 'x')).detail).toBe('offline');
    const notError = async () => {
      throw 'boom';
    };
    expect(
      (
        await createChecks({
          api: restClientFromContext(sdp.context, { fetch: notError }),
          bridge: createBridge(sdp.context, sdp),
          fetch: notError,
        }).read('1')
      ).result.detail,
    ).toBe('boom');
  });

  it('sends the undocumented events', async () => {
    const { sdp, checks, state } = setup();
    const next = await runAction('events', { ...state, story }, checks, '');
    expect(sdp.messages.map((m) => m.event_name)).toEqual([
      'octane_select_entity',
      'octane_report_error',
    ]);
    expect(next.results[0]?.check).toBe('Undocumented events');
  });

  it('does nothing without a single selection or a loaded story', async () => {
    const { checks, state } = setup({});
    expect(await runAction('read', state, checks, '')).toBe(state);
    const one = setup();
    expect(await runAction('write-without-xsrf', one.state, one.checks, '')).toBe(one.state);
  });
});
