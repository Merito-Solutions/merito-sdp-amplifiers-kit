/**
 * Reads a story from a real SDP workspace (us#22005). Runs in CI with the repository's SDP secrets and
 * is skipped where they aren't set, such as local runs and pull requests from forks.
 */
import { beforeEach, describe, expect, it } from 'vitest';
import { createRestClient, type EntityList, type FetchLike } from './rest.ts';

const { SDP_URL, SDP_SHARED_SPACE, SDP_WORKSPACE, SDP_CLIENT_ID, SDP_CLIENT_SECRET } = process.env;
const configured = Boolean(
  SDP_URL && SDP_SHARED_SPACE && SDP_WORKSPACE && SDP_CLIENT_ID && SDP_CLIENT_SECRET,
);

/** Signs in with the API access key and returns a fetch that sends the session cookies. */
async function signedInFetch(baseUrl: string): Promise<FetchLike> {
  const response = await fetch(`${baseUrl}/authentication/sign_in`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ client_id: SDP_CLIENT_ID, client_secret: SDP_CLIENT_SECRET }),
  });
  if (!response.ok) {
    throw new Error(`SDP sign-in failed with HTTP ${response.status}`);
  }
  const cookie = response.headers
    .getSetCookie()
    .map((c) => c.split(';')[0])
    .join('; ');
  return (input, init) =>
    fetch(input, {
      ...init,
      headers: { ...(init.headers as Record<string, string>), Cookie: cookie },
    });
}

describe.skipIf(!configured)('REST client against SDP', () => {
  beforeEach(async ({ annotate }) => {
    await annotate('us#22005', 'work_item');
  });

  it('reads a story from the workspace', async () => {
    const baseUrl = (SDP_URL ?? '').replace(/\/+$/, '');
    const client = createRestClient({
      baseUrl,
      sharedSpace: SDP_SHARED_SPACE ?? '',
      workspace: SDP_WORKSPACE ?? '',
      clientType: 'merito-amplifiers-sdk-test',
      fetch: await signedInFetch(baseUrl),
    });

    const list = await client.get<EntityList<{ id: string }>>('stories', {
      fields: ['id'],
      limit: 1,
    });
    const id = list.data[0]?.id;
    expect(id).toBeTruthy();

    const story = await client.get<{ id: string; name: string; type: string }>(`stories/${id}`, {
      fields: ['id', 'name'],
    });
    expect(story).toMatchObject({ id, type: 'story' });
    expect(typeof story.name).toBe('string');
  }, 30_000);
});
