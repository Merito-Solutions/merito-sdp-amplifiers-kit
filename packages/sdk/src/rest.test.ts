import { beforeEach, describe, expect, it, vi } from 'vitest';
import { parseContext } from './context.ts';
import { createRestClient, type FetchLike, restClientFromContext, SdpRestError } from './rest.ts';

type Call = { url: string; init: RequestInit };

function mockFetch(responses: Response[] = [new Response('{"data":[]}')]) {
  const calls: Call[] = [];
  const fetch: FetchLike = async (url, init) => {
    calls.push({ url, init });
    return responses.shift() ?? new Response('{}');
  };
  return { calls, fetch };
}

const headers = (call: Call | undefined) => (call?.init.headers ?? {}) as Record<string, string>;

describe('REST client', () => {
  beforeEach(async ({ annotate }) => {
    await annotate('us#22005', 'work_item');
  });

  it('builds workspace URLs and list parameters', async () => {
    const { calls, fetch } = mockFetch();
    const client = createRestClient({
      baseUrl: 'https://sdp.example.com/',
      sharedSpace: '1001',
      workspace: '2002',
      fetch,
    });
    await client.get('/work_items', {
      fields: ['id', 'name'],
      query: '"phase EQ {id=1}"',
      orderBy: '-id',
      limit: 5,
      offset: 10,
    });
    expect(client.workspaceUrl).toBe(
      'https://sdp.example.com/api/shared_spaces/1001/workspaces/2002',
    );
    const url = new URL(calls[0]?.url ?? '');
    expect(url.pathname).toBe('/api/shared_spaces/1001/workspaces/2002/work_items');
    expect(Object.fromEntries(url.searchParams)).toEqual({
      fields: 'id,name',
      query: '"phase EQ {id=1}"',
      order_by: '-id',
      limit: '5',
      offset: '10',
    });
    expect(calls[0]?.init).toMatchObject({ method: 'GET', credentials: 'include' });
  });

  it('sends no XSRF header on reads', async () => {
    const { calls, fetch } = mockFetch();
    const client = createRestClient({ sharedSpace: '1', workspace: '2', xsrfToken: 't', fetch });
    await client.get('stories/5', {});
    expect(calls[0]?.url).toBe('/api/shared_spaces/1/workspaces/2/stories/5');
    expect(headers(calls[0])).not.toHaveProperty('XSRF-HEADER');
    expect(headers(calls[0])).not.toHaveProperty('Content-Type');
  });

  it('sends the XSRF header on every write', async () => {
    const { calls, fetch } = mockFetch([
      new Response('{"id":"1"}'),
      new Response('{"id":"1"}'),
      new Response(''),
    ]);
    const client = createRestClient({ sharedSpace: '1', workspace: '2', xsrfToken: 'tok', fetch });
    await expect(client.post('stories', { data: [{ name: 'x' }] })).resolves.toEqual({ id: '1' });
    await client.put('stories/1', { name: 'y' });
    await expect(client.delete('stories/1')).resolves.toBeUndefined();
    expect(calls.map((c) => [c.init.method, headers(c)['XSRF-HEADER']])).toEqual([
      ['POST', 'tok'],
      ['PUT', 'tok'],
      ['DELETE', 'tok'],
    ]);
    expect(calls[1]?.init.body).toBe('{"name":"y"}');
    expect(headers(calls[1])['Content-Type']).toBe('application/json');
  });

  it('refuses writes without an XSRF token', async () => {
    const { calls, fetch } = mockFetch();
    const client = createRestClient({ sharedSpace: '1', workspace: '2', fetch });
    await expect(client.put('stories/1', {})).rejects.toThrow('needs an XSRF token');
    expect(calls).toHaveLength(0);
  });

  it('sends the client type when given', async () => {
    const { calls, fetch } = mockFetch();
    await createRestClient({ sharedSpace: '1', workspace: '2', clientType: 'amp', fetch }).get('x');
    expect(headers(calls[0]).HPECLIENTTYPE).toBe('amp');
  });

  it('normalizes SDP JSON errors', async () => {
    const body = '{"error_code":"platform.unknown_field","description":"Unknown field: foo"}';
    const { fetch } = mockFetch([new Response(body, { status: 400 })]);
    const client = createRestClient({ sharedSpace: '1', workspace: '2', fetch });
    const error = await client.get('stories', { fields: ['foo'] }).catch((e: unknown) => e);
    expect(error).toBeInstanceOf(SdpRestError);
    expect(error).toMatchObject({
      status: 400,
      errorCode: 'platform.unknown_field',
      method: 'GET',
      path: 'stories',
      message: 'SDP GET stories failed with HTTP 400: Unknown field: foo',
    });
  });

  it('normalizes non-JSON and empty errors', async () => {
    const { fetch } = mockFetch([
      new Response('<html>Bad gateway</html>', { status: 502 }),
      new Response('', { status: 401, statusText: 'Unauthorized' }),
      new Response('{"description":null}', { status: 403, statusText: 'Forbidden' }),
    ]);
    const client = createRestClient({ sharedSpace: '1', workspace: '2', fetch });
    await expect(client.get('a')).rejects.toThrow('HTTP 502: <html>Bad gateway</html>');
    await expect(client.get('b')).rejects.toMatchObject({ status: 401, errorCode: undefined });
    await expect(client.get('c')).rejects.toThrow('HTTP 403: Forbidden');
  });

  it('creates a client from the URL context', async () => {
    const { calls, fetch } = mockFetch();
    const context = parseContext(
      'https://sdp.example.com/b/i.html?shared_space=7&workspace=8&octane_url=https%3A%2F%2Fsdp.example.com&xsrf_token=x1',
    );
    await restClientFromContext(context, { fetch }).put('stories/3', {});
    expect(calls[0]?.url).toBe(
      'https://sdp.example.com/api/shared_spaces/7/workspaces/8/stories/3',
    );
    expect(headers(calls[0])['XSRF-HEADER']).toBe('x1');
  });

  it('requires shared_space and workspace in the context', () => {
    expect(() => restClientFromContext(parseContext('https://x.example/?workspace=1'))).toThrow(
      'missing shared_space or workspace',
    );
  });

  it('defaults to the global fetch', async () => {
    const fetch = vi.fn(async () => new Response('{"ok":true}'));
    vi.stubGlobal('fetch', fetch);
    try {
      await expect(
        createRestClient({ sharedSpace: '1', workspace: '2' }).get('x'),
      ).resolves.toEqual({
        ok: true,
      });
      expect(fetch).toHaveBeenCalledOnce();
    } finally {
      vi.unstubAllGlobals();
    }
  });
});
