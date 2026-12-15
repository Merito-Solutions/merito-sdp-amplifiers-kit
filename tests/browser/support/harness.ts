/**
 * Browser test harness (us#20024): opens a built plugin inside the simulated SDP host the way SDP
 * would, answers its REST calls with canned data, and records what it sent. No tenant is involved,
 * and every value below is a placeholder.
 */
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { test as base, expect, type FrameLocator, type Page } from '@playwright/test';

const ROOT = resolve(import.meta.dirname, '../../..');

/** Where the harness server runs (playwright.config.ts starts it). */
export const ORIGIN = `http://127.0.0.1:${process.env.HARNESS_PORT ?? 4321}`;

/** Placeholder values for SDP's URL tokens. */
export const TOKENS = {
  shared_space: '1001',
  workspace: '1002',
  xsrf_token: 'harness-xsrf-token',
  user_login: 'demo.user',
  user_email: 'demo.user@example.com',
  panel_id: 'harness-panel',
  dialog_id: 'harness-dialog',
  query: '',
  all_selected: 'false',
  context_release: '',
  context_sprint: '',
  context_milestone: '',
  context_program: '',
} as const;

export type HttpMethod = 'GET' | 'POST' | 'PUT' | 'DELETE';

/** A canned REST reply. path is relative to the workspace, such as features/10 or work_items. */
export interface RestReply {
  readonly method?: HttpMethod;
  readonly path: string | RegExp;
  readonly body: unknown;
  readonly status?: number;
}

export interface RecordedRequest {
  readonly method: string;
  /** The path after /workspaces/<id>/, without the query string. */
  readonly path: string;
  readonly query: URLSearchParams;
  readonly headers: Record<string, string>;
  readonly body: unknown;
}

export interface SdpMessage {
  readonly event_name: string;
  readonly shared_space?: string;
  readonly workspace?: string;
  readonly data?: Record<string, unknown>;
}

export interface OpenOptions {
  readonly entityType?: string;
  readonly entityIds?: readonly string[];
  /** Replaces placeholder token values, such as context_release. */
  readonly tokens?: Partial<Record<keyof typeof TOKENS, string>>;
  readonly rest?: readonly RestReply[];
  /** What SDP answers to octane_read_settings. */
  readonly settings?: unknown;
  /** Show the plugin as a dialog (toolbar buttons) instead of a side panel. */
  readonly dialog?: boolean;
}

export interface OpenedPlugin {
  /** The plugin's page, inside the host. */
  readonly frame: FrameLocator;
  /** Every REST request the plugin made, in order. */
  readonly requests: RecordedRequest[];
  /** The events the plugin has posted to SDP so far. */
  events(): Promise<SdpMessage[]>;
  /** Waits for the plugin to post an event, and returns its latest one. */
  event(name: string): Promise<SdpMessage>;
  /** Changes the selection, as SDP does when the user selects other entities. */
  select(ids: readonly string[]): Promise<void>;
  /** Adds or replaces REST replies after the plugin opened. */
  reply(...replies: RestReply[]): void;
}

interface ActionConfiguration {
  readonly name: string;
  readonly title: string;
  readonly url: string;
}

export function readConfiguration(kind: string, name: string): ActionConfiguration {
  const path = resolve(ROOT, 'extensions', kind, name, 'action-configuration.json');
  return JSON.parse(readFileSync(path, 'utf8')) as ActionConfiguration;
}

/**
 * Fills the plugin's URL template from action-configuration.json, as SDP does. Fails on a token the
 * harness doesn't know, so a typo in a template fails the test.
 */
export function pluginUrl(kind: string, name: string, values: Record<string, string>): string {
  const { url } = readConfiguration(kind, name);
  return url.replace(/\{([a-z_]+)\}/g, (_, token: string) => {
    const value = values[token];
    if (value === undefined) throw new Error(`${kind}/${name}: unknown URL token {${token}}`);
    return token === 'bundle_url' ? value : encodeURIComponent(value);
  });
}

const API = /\/api\/shared_spaces\/[^/]+\/workspaces\/[^/]+\/([^?]*)/;

export async function openPlugin(
  page: Page,
  kind: string,
  name: string,
  options: OpenOptions = {},
): Promise<OpenedPlugin> {
  const origin = ORIGIN;
  const replies: RestReply[] = [...(options.rest ?? [])];
  const requests: RecordedRequest[] = [];

  await page.route(`${origin}/sdp/**`, async (route) => {
    const request = route.request();
    const url = new URL(request.url());
    const path = API.exec(url.pathname)?.[1] ?? url.pathname;
    const raw = request.postData();
    requests.push({
      method: request.method(),
      path,
      query: url.searchParams,
      headers: request.headers(),
      body: raw ? JSON.parse(raw) : undefined,
    });
    // The latest matching reply wins, so a test can replace a reply after a save.
    const reply = [...replies]
      .reverse()
      .find(
        (r) =>
          (r.method ?? 'GET') === request.method() &&
          (typeof r.path === 'string' ? r.path === path : r.path.test(path)),
      );
    const status = reply ? (reply.status ?? 200) : 404;
    await page
      .evaluate(
        (text) =>
          (window as unknown as { harness?: { logRequest(t: string): void } }).harness?.logRequest(
            text,
          ),
        `${request.method()} ${path} → ${status}`,
      )
      .catch(() => undefined);
    await route.fulfill({
      status,
      contentType: 'application/json',
      body: JSON.stringify(
        reply
          ? reply.body
          : { error_code: 'harness.no_reply', description: `${request.method()} ${path}` },
      ),
    });
  });

  const values: Record<string, string> = {
    ...TOKENS,
    ...options.tokens,
    bundle_url: `/plugins/${kind}/${name}`,
    octane_url: `${origin}/sdp`,
    entity_type: options.entityType ?? '',
    entity_ids: (options.entityIds ?? []).join(','),
  };
  const src = pluginUrl(kind, name, values);
  const { title } = readConfiguration(kind, name);
  const host = new URLSearchParams({ src, title, mode: options.dialog ? 'dialog' : 'panel' });
  await page.goto(`/host.html?${host}`);
  if (options.settings !== undefined) {
    await page.evaluate((s) => {
      (window as unknown as { harness: { settings: unknown } }).harness.settings = s;
    }, options.settings);
  }

  const events = () =>
    page.evaluate(
      () => (window as unknown as { harness: { events: SdpMessage[] } }).harness.events,
    );
  return {
    frame: page.frameLocator('#plugin'),
    requests,
    events,
    event: async (eventName) => {
      await expect
        .poll(async () => (await events()).some((e) => e.event_name === eventName))
        .toBe(true);
      return (await events()).filter((e) => e.event_name === eventName).at(-1) as SdpMessage;
    },
    select: (ids) =>
      page.evaluate(
        (next) => {
          (window as unknown as { harness: { select(ids: string[]): void } }).harness.select(next);
        },
        [...ids],
      ),
    reply: (...more) => {
      replies.push(...more);
    },
  };
}

/** Links a browser test to the SDP work item it covers, like annotate() in the unit tests. */
export function covers(...workItems: string[]) {
  return { annotation: workItems.map((description) => ({ type: 'work_item', description })) };
}

/** Pauses for demo videos (DEMO=1) so a viewer can follow each step; no-op otherwise. */
export async function beat(page: Page, ms = 900): Promise<void> {
  if (process.env.DEMO) await page.waitForTimeout(ms);
}

export const test = base;
export { expect };
