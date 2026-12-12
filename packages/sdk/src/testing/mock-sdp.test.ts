import { beforeEach, describe, expect, it } from 'vitest';
import { createBridge } from '../bridge.ts';
import { onContextChange } from '../context.ts';
import { restClientFromContext } from '../rest.ts';
import { createMockSdp } from './mock-sdp.ts';

describe('mocked SDP parent', () => {
  beforeEach(async ({ annotate }) => {
    await annotate('us#21011', 'work_item');
  });

  it('builds the URL SDP would load, with selection tokens in the hash', () => {
    const sdp = createMockSdp({
      entityIds: ['7', '8'],
      entityType: 'defect',
      pagePath: 'x/index.html',
    });
    const url = new URL(sdp.url);
    expect(url.pathname).toBe('/bundles/x/index.html');
    expect(url.searchParams.get('workspace')).toBe('1002');
    expect(url.hash).toContain('entity_ids=7%2C8');
    expect(sdp.context).toMatchObject({
      sharedSpace: '1001',
      workspace: '1002',
      entityIds: ['7', '8'],
      entityType: 'defect',
      allSelected: false,
      octaneUrl: 'https://sdp.example.com',
      xsrfToken: 'test-xsrf-token',
      panelId: 'panel-1',
      dialogId: undefined,
    });
  });

  it('accepts custom tokens', () => {
    const sdp = createMockSdp({
      sharedSpace: '5',
      workspace: '6',
      query: '"id EQ 1"',
      allSelected: true,
      octaneUrl: 'https://other.example.com',
      xsrfToken: 'x',
      userLogin: 'u',
      panelId: 'p',
      dialogId: 'd',
    });
    expect(sdp.context).toMatchObject({
      sharedSpace: '5',
      workspace: '6',
      query: '"id EQ 1"',
      allSelected: true,
      selectionCapped: true,
      octaneUrl: 'https://other.example.com',
      xsrfToken: 'x',
      userLogin: 'u',
      panelId: 'p',
      dialogId: 'd',
    });
  });

  it('records messages and simulates selection changes', () => {
    const sdp = createMockSdp({ entityIds: ['1'] });
    const seen: string[][] = [];
    const stop = onContextChange((c) => seen.push([...c.entityIds]), sdp.window);
    sdp.select(['2', '3'], 'story');
    stop();
    sdp.select(['4']);

    createBridge(sdp.context, { target: sdp.target, source: sdp.source }).refreshList('story');
    expect(seen).toEqual([['2', '3']]);
    expect(sdp.context.entityType).toBe('story');
    expect(sdp.messagesNamed('octane_refresh_list')).toHaveLength(1);
    expect(sdp.messages[0]).toMatchObject({ shared_space: '1001', workspace: '1002' });
  });

  it('answers settings requests', async () => {
    const sdp = createMockSdp();
    const bridge = createBridge(sdp.context, { target: sdp.target, source: sdp.source });
    const settings = bridge.readSettings();
    sdp.replySettings({ text: 'saved' });
    await expect(settings).resolves.toEqual({ text: 'saved' });
  });

  it('serves canned REST responses and records requests', async () => {
    const sdp = createMockSdp();
    sdp.respond('GET', 'stories/5', { id: '5', name: 'A story' });
    sdp.respond('PUT', /^stories\/\d+$/, { id: '5' });
    const api = restClientFromContext(sdp.context, { fetch: sdp.fetch });

    await expect(api.get('stories/5', { fields: ['name'] })).resolves.toEqual({
      id: '5',
      name: 'A story',
    });
    await api.put('stories/5', { name: 'B' });
    await expect(api.delete('stories/5')).rejects.toMatchObject({
      status: 404,
      errorCode: 'mock.no_route',
    });
    expect(sdp.requests.map((r) => [r.method, r.path, r.body])).toEqual([
      ['GET', 'stories/5?fields=name', undefined],
      ['PUT', 'stories/5', { name: 'B' }],
      ['DELETE', 'stories/5', undefined],
    ]);
    expect(sdp.requests[1]?.headers['XSRF-HEADER']).toBe('test-xsrf-token');
  });

  it('removes reply listeners', () => {
    const sdp = createMockSdp();
    const seen: unknown[] = [];
    const listener = (event: { data: unknown }) => seen.push(event.data);
    sdp.source.addEventListener('message', listener);
    sdp.replySettings(1);
    sdp.source.removeEventListener('message', listener);
    sdp.source.removeEventListener('message', listener);
    sdp.replySettings(2);
    expect(seen).toHaveLength(1);
  });
});
