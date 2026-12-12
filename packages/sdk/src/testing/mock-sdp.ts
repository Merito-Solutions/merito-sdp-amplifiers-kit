/**
 * A stand-in for SDP for Amplifier tests (us#21011): it builds the URL SDP would load, records the
 * messages an Amplifier posts, simulates selection changes and settings replies, and serves canned REST
 * responses. Pass its `target`, `source`, `window` and `fetch` where the SDK accepts them.
 */
import type { MessageSource, MessageTarget, SdpMessage } from '../bridge.ts';
import { type AmplifierContext, type ContextSource, parseContext } from '../context.ts';
import type { FetchLike, HttpMethod } from '../rest.ts';

export interface MockSdpOptions {
  readonly sharedSpace?: string;
  readonly workspace?: string;
  readonly entityIds?: readonly string[];
  readonly entityType?: string;
  readonly query?: string;
  readonly allSelected?: boolean;
  readonly octaneUrl?: string;
  readonly xsrfToken?: string;
  readonly userLogin?: string;
  readonly panelId?: string;
  /** Set for an Amplifier running in a dialog, such as a toolbar button with a dialog size. */
  readonly dialogId?: string;
  /** Where the Amplifier's page is served, under the bundle. */
  readonly pagePath?: string;
}

export interface RecordedRequest {
  readonly method: HttpMethod;
  /** The path after the workspace, with any query string. */
  readonly path: string;
  readonly headers: Readonly<Record<string, string>>;
  readonly body: unknown;
}

export interface MockSdp {
  /** The Amplifier URL, with stable tokens in the query string and selection tokens in the hash. */
  readonly url: string;
  /** The context the Amplifier would parse from the current URL. */
  readonly context: AmplifierContext;
  /** Pass as the bridge's target: records every message posted to SDP. */
  readonly target: MessageTarget;
  /** Pass as the bridge's source: delivers SDP's replies. */
  readonly source: MessageSource;
  /** Pass to onContextChange: a window whose hash changes when the selection does. */
  readonly window: ContextSource;
  /** Pass as the REST client's fetch: answers from respond() and records requests. */
  readonly fetch: FetchLike;
  /** Messages posted to SDP, in order. */
  readonly messages: readonly SdpMessage[];
  /** REST requests made, in order. */
  readonly requests: readonly RecordedRequest[];
  /** The messages with this event name. */
  messagesNamed(eventName: string): SdpMessage[];
  /** Simulates the user selecting other entities: updates the hash and fires hashchange. */
  select(entityIds: readonly string[], entityType?: string): void;
  /** Replies to octane_read_settings with these settings. */
  replySettings(data: unknown): void;
  /** Sends any message from SDP, such as octane_widget_configuration, to the Amplifier. */
  reply(eventName: string, data: unknown): void;
  /** Answers REST requests whose method and workspace path match. */
  respond(method: HttpMethod, path: string | RegExp, body: unknown, status?: number): void;
}

const API_PREFIX = /^.*\/api\/shared_spaces\/[^/]+\/workspaces\/[^/]+\//;

export function createMockSdp(options: MockSdpOptions = {}): MockSdp {
  const octaneUrl = options.octaneUrl ?? 'https://sdp.example.com';
  const query = new URLSearchParams({
    shared_space: options.sharedSpace ?? '1001',
    workspace: options.workspace ?? '1002',
    octane_url: octaneUrl,
    xsrf_token: options.xsrfToken ?? 'test-xsrf-token',
    user_login: options.userLogin ?? 'tester@example.com',
    panel_id: options.panelId ?? 'panel-1',
  });
  if (options.dialogId !== undefined) query.set('dialog_id', options.dialogId);
  const page = `${octaneUrl}/bundles/${options.pagePath ?? 'amplifier/index.html'}?${query}`;

  let selection = {
    entityIds: [...(options.entityIds ?? [])],
    entityType: options.entityType ?? 'work_item',
  };
  const hash = () =>
    `#${new URLSearchParams({
      entity_ids: selection.entityIds.join(','),
      entity_type: selection.entityType,
      query: options.query ?? '',
      all_selected: String(options.allSelected ?? false),
    })}`;

  const location = { href: page + hash() };
  const pageEvents = new EventTarget();
  const replies = new EventTarget();
  const messages: SdpMessage[] = [];
  const requests: RecordedRequest[] = [];
  const routes: { method: HttpMethod; path: string | RegExp; body: unknown; status: number }[] = [];
  const listeners = new Map<(event: { data: unknown }) => void, EventListener>();

  return {
    get url() {
      return location.href;
    },
    get context() {
      return parseContext(location.href);
    },
    target: {
      postMessage: (message) => {
        messages.push(message as SdpMessage);
      },
    },
    source: {
      addEventListener: (_type, listener) => {
        const wrapped: EventListener = (event) => listener(event as MessageEvent);
        listeners.set(listener, wrapped);
        replies.addEventListener('message', wrapped);
      },
      removeEventListener: (_type, listener) => {
        const wrapped = listeners.get(listener);
        if (wrapped) replies.removeEventListener('message', wrapped);
        listeners.delete(listener);
      },
    },
    window: {
      location,
      addEventListener: (type, listener) => pageEvents.addEventListener(type, listener),
      removeEventListener: (type, listener) => pageEvents.removeEventListener(type, listener),
    },
    fetch: async (input, init) => {
      const method = init.method as HttpMethod;
      const path = input.replace(API_PREFIX, '');
      const body = typeof init.body === 'string' ? JSON.parse(init.body) : undefined;
      requests.push({
        method,
        path,
        headers: { ...(init.headers as Record<string, string>) },
        body,
      });
      const route = routes.find(
        (r) =>
          r.method === method &&
          (typeof r.path === 'string' ? path.split('?')[0] === r.path : r.path.test(path)),
      );
      if (!route) {
        const error = { error_code: 'mock.no_route', description: `No mock for ${method} ${path}` };
        return new Response(JSON.stringify(error), { status: 404 });
      }
      return new Response(JSON.stringify(route.body), { status: route.status });
    },
    messages,
    requests,
    messagesNamed: (eventName) => messages.filter((m) => m.event_name === eventName),
    select: (entityIds, entityType) => {
      selection = { entityIds: [...entityIds], entityType: entityType ?? selection.entityType };
      location.href = page + hash();
      pageEvents.dispatchEvent(new Event('hashchange'));
    },
    replySettings: (data) => {
      replies.dispatchEvent(
        new MessageEvent('message', { data: { event_name: 'octane_settings', data } }),
      );
    },
    reply: (eventName, data) => {
      replies.dispatchEvent(new MessageEvent('message', { data: { event_name: eventName, data } }));
    },
    respond: (method, path, body, status = 200) => {
      routes.push({ method, path, body, status });
    },
  };
}
