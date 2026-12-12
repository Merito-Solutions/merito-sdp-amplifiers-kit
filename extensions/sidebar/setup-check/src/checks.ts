/**
 * The checks Setup Check runs against SDP (us#21004). Each returns a result to show, never throws.
 * Writes happen only when the user asks for them, and only change the story's name to what they typed.
 */
import {
  type Bridge,
  type FetchLike,
  type RestClient,
  SdpRestError,
} from '@merito-sdp-amplifiers/sdk';

export interface Story {
  readonly id: string;
  readonly name: string;
  readonly subtype?: string;
}

export interface CheckResult {
  readonly check: string;
  readonly ok: boolean;
  readonly detail: string;
}

export interface Checks {
  /** GET the work item through REST. */
  read(id: string): Promise<{ result: CheckResult; story?: Story }>;
  /** PUT a new name with XSRF-HEADER, then ask SDP to refresh the entity. */
  write(id: string, name: string): Promise<CheckResult>;
  /** PUT the unchanged name without XSRF-HEADER: SDP should reject it. */
  writeWithoutXsrf(story: Story): Promise<CheckResult>;
  /** Sends the events whose payloads OpenText doesn't fully document. */
  sendEvents(id: string): CheckResult;
}

export interface ChecksOptions {
  readonly api: RestClient;
  readonly bridge: Bridge;
  /** Used for the deliberate request without XSRF-HEADER, which the REST client refuses to send. */
  readonly fetch: FetchLike;
}

function describeError(error: unknown): string {
  if (error instanceof SdpRestError) {
    return `HTTP ${error.status}${error.errorCode ? ` (${error.errorCode})` : ''}`;
  }
  return error instanceof Error ? error.message : String(error);
}

export function createChecks({ api, bridge, fetch }: ChecksOptions): Checks {
  return {
    async read(id) {
      try {
        const story = await api.get<Story>(`work_items/${id}`, {
          fields: ['id', 'name', 'subtype'],
        });
        return {
          story,
          result: {
            check: 'Read (GET)',
            ok: true,
            detail: `Read ${story.subtype ?? 'work item'} ${story.id}`,
          },
        };
      } catch (error) {
        return { result: { check: 'Read (GET)', ok: false, detail: describeError(error) } };
      }
    },

    async write(id, name) {
      try {
        await api.put(`work_items/${id}`, { name });
        bridge.refreshEntity('work_item', [id]);
        return {
          check: 'Write with XSRF (PUT)',
          ok: true,
          detail: 'Saved and sent octane_refresh_entity: check that SDP shows the new name',
        };
      } catch (error) {
        return { check: 'Write with XSRF (PUT)', ok: false, detail: describeError(error) };
      }
    },

    async writeWithoutXsrf(story) {
      const check = 'Write without XSRF (PUT)';
      try {
        const response = await fetch(`${api.workspaceUrl}/work_items/${story.id}`, {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
          body: JSON.stringify({ name: story.name }),
          credentials: 'include',
        });
        return response.ok
          ? { check, ok: false, detail: `SDP accepted the write (HTTP ${response.status})` }
          : { check, ok: true, detail: `Rejected as expected (HTTP ${response.status})` };
      } catch (error) {
        return { check, ok: false, detail: describeError(error) };
      }
    },

    sendEvents(id) {
      bridge.selectEntity('work_item', id);
      bridge.reportError('Setup Check: test entry, safe to ignore');
      return {
        check: 'Undocumented events',
        ok: true,
        detail:
          "Sent octane_select_entity and octane_report_error: check that the entity is selected and SDP's error log has the entry",
      };
    },
  };
}
