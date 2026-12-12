/**
 * A small typed client for SDP's REST API (us#22005).
 *
 * In the browser an Amplifier calls REST with the user's session cookies. SDP requires the XSRF-HEADER
 * header, set to the {xsrf_token} URL token, on PUT, POST and DELETE requests; reads don't send it.
 * Paths are relative to the workspace: /api/shared_spaces/{id}/workspaces/{id}/<path>.
 */
import type { AmplifierContext } from './context.ts';

export type HttpMethod = 'GET' | 'POST' | 'PUT' | 'DELETE';

/** The fetch function the client uses; inject one in tests or outside the browser. */
export type FetchLike = (input: string, init: RequestInit) => Promise<Response>;

export interface RestClientOptions {
  /** The SDP site, such as https://sdp.example.com. Empty for same-origin requests (bundled plugins). */
  readonly baseUrl?: string | undefined;
  readonly sharedSpace: string;
  readonly workspace: string;
  /** Sent as XSRF-HEADER on writes. */
  readonly xsrfToken?: string | undefined;
  /** Sent as HPECLIENTTYPE so SDP can identify the Amplifier in its logs. Optional. */
  readonly clientType?: string | undefined;
  /** Defaults to the global fetch. */
  readonly fetch?: FetchLike | undefined;
}

export interface ListParams {
  /** Fields to return, such as ['id', 'name', 'phase']. */
  readonly fields?: readonly string[];
  /** An SDP query, such as `"phase EQ {id=1001}"`. Wrap it in double quotes as SDP expects. */
  readonly query?: string;
  readonly orderBy?: string;
  readonly limit?: number;
  readonly offset?: number;
}

export interface EntityList<Entity> {
  readonly data: Entity[];
  readonly total_count?: number;
}

/** An SDP REST error, normalized from the response. */
export class SdpRestError extends Error {
  readonly status: number;
  /** SDP's error_code, such as platform.unknown_field, when the response has one. */
  readonly errorCode: string | undefined;

  constructor(
    readonly method: HttpMethod,
    readonly path: string,
    status: number,
    errorCode: string | undefined,
    description: string,
  ) {
    super(`SDP ${method} ${path} failed with HTTP ${status}: ${description}`);
    this.name = 'SdpRestError';
    this.status = status;
    this.errorCode = errorCode;
  }
}

export interface RestClient {
  /** The workspace's REST base URL, without a trailing slash. */
  readonly workspaceUrl: string;
  get<T = unknown>(path: string, params?: ListParams): Promise<T>;
  post<T = unknown>(path: string, body: unknown): Promise<T>;
  put<T = unknown>(path: string, body: unknown): Promise<T>;
  delete<T = unknown>(path: string): Promise<T>;
}

function toSearch(params: ListParams | undefined): string {
  if (!params) {
    return '';
  }
  const search = new URLSearchParams();
  if (params.fields?.length) search.set('fields', params.fields.join(','));
  if (params.query) search.set('query', params.query);
  if (params.orderBy) search.set('order_by', params.orderBy);
  if (params.limit !== undefined) search.set('limit', String(params.limit));
  if (params.offset !== undefined) search.set('offset', String(params.offset));
  const text = search.toString();
  return text ? `?${text}` : '';
}

async function readError(
  response: Response,
): Promise<{ code: string | undefined; description: string }> {
  const text = await response.text();
  try {
    const body = JSON.parse(text) as { error_code?: string; description?: string };
    return { code: body.error_code, description: body.description ?? response.statusText };
  } catch {
    return { code: undefined, description: text.slice(0, 200) || response.statusText };
  }
}

export function createRestClient(options: RestClientOptions): RestClient {
  const fetchFn = options.fetch ?? ((input, init) => globalThis.fetch(input, init));
  const base = (options.baseUrl ?? '').replace(/\/+$/, '');
  const workspaceUrl = `${base}/api/shared_spaces/${encodeURIComponent(options.sharedSpace)}/workspaces/${encodeURIComponent(options.workspace)}`;

  async function send<T>(
    method: HttpMethod,
    path: string,
    body?: unknown,
    search = '',
  ): Promise<T> {
    const headers: Record<string, string> = { Accept: 'application/json' };
    if (body !== undefined) headers['Content-Type'] = 'application/json';
    if (options.clientType) headers.HPECLIENTTYPE = options.clientType;
    if (method !== 'GET') {
      if (!options.xsrfToken) {
        throw new Error(
          `SDP ${method} ${path} needs an XSRF token; pass the {xsrf_token} URL token`,
        );
      }
      headers['XSRF-HEADER'] = options.xsrfToken;
    }
    const init: RequestInit = { method, headers, credentials: 'include' };
    if (body !== undefined) init.body = JSON.stringify(body);
    const response = await fetchFn(`${workspaceUrl}/${path.replace(/^\/+/, '')}${search}`, init);
    if (!response.ok) {
      const { code, description } = await readError(response);
      throw new SdpRestError(method, path, response.status, code, description);
    }
    const text = await response.text();
    return (text ? JSON.parse(text) : undefined) as T;
  }

  return {
    workspaceUrl,
    get: (path, params) => send('GET', path, undefined, toSearch(params)),
    post: (path, body) => send('POST', path, body),
    put: (path, body) => send('PUT', path, body),
    delete: (path) => send('DELETE', path),
  };
}

/** Creates a client from the Amplifier's URL context. */
export function restClientFromContext(
  context: AmplifierContext,
  options: Pick<RestClientOptions, 'clientType' | 'fetch' | 'baseUrl'> = {},
): RestClient {
  if (!context.sharedSpace || !context.workspace) {
    throw new Error('The URL is missing shared_space or workspace; add them to the action URL');
  }
  return createRestClient({
    baseUrl: options.baseUrl ?? context.octaneUrl,
    sharedSpace: context.sharedSpace,
    workspace: context.workspace,
    xsrfToken: context.xsrfToken,
    clientType: options.clientType,
    fetch: options.fetch,
  });
}
