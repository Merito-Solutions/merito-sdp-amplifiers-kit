import { beforeEach, describe, expect, it } from 'vitest';
import { restClientFromContext, SdpRestError } from './rest.ts';
import { createMockSdp } from './testing/mock-sdp.ts';
import { expectSubtype, subtypeLabel, WrongSubtypeError } from './work-items.ts';

function setup() {
  const sdp = createMockSdp({ entityIds: ['1001'], entityType: 'work_item' });
  const api = restClientFromContext(sdp.context, { fetch: sdp.fetch });
  const readStory = () => api.get<{ id: string }>('stories/1001');
  return { sdp, api, readStory };
}

describe('Work item subtypes', () => {
  beforeEach(async ({ annotate }) => {
    await annotate('defect#19026', 'work_item');
  });

  it('names subtypes with their article', () => {
    expect(subtypeLabel('story')).toBe('a user story');
    expect(subtypeLabel('defect')).toBe('a defect');
    expect(subtypeLabel('quality_story')).toBe('a quality story');
    expect(subtypeLabel('epic')).toBe('an epic');
    expect(subtypeLabel('feature')).toBe('a feature');
    expect(subtypeLabel('incident_report')).toBe('an incident report');
    expect(subtypeLabel('custom_item')).toBe('a custom item');
  });

  it('returns what the load returns, with no extra request', async () => {
    const { sdp, api, readStory } = setup();
    sdp.respond('GET', 'stories/1001', { id: '1001' });
    await expect(expectSubtype(api, '1001', 'story', readStory)).resolves.toEqual({ id: '1001' });
    expect(sdp.requests).toHaveLength(1);
  });

  it('reports a different subtype when the load answers 404', async () => {
    const { sdp, api, readStory } = setup();
    sdp.respond('GET', 'stories/1001', { error_code: 'platform.entity_not_found' }, 404);
    sdp.respond('GET', 'work_items/1001', { id: '1001', subtype: 'defect' });
    const error = await expectSubtype(api, '1001', 'story', readStory).catch((e: unknown) => e);
    expect(error).toBeInstanceOf(WrongSubtypeError);
    expect(error).toMatchObject({ id: '1001', subtype: 'defect', expected: 'story' });
    expect((error as Error).message).toBe('Work item 1001 is a defect, not a user story');
    expect(sdp.requests[1]?.path).toBe('work_items/1001?fields=subtype');
  });

  it('rethrows the 404 when the item is the expected subtype or has none', async () => {
    for (const subtype of ['story', null]) {
      const { sdp, api, readStory } = setup();
      sdp.respond('GET', 'stories/1001', { error_code: 'platform.entity_not_found' }, 404);
      sdp.respond('GET', 'work_items/1001', { id: '1001', subtype });
      const error = await expectSubtype(api, '1001', 'story', readStory).catch((e: unknown) => e);
      expect(error).toBeInstanceOf(SdpRestError);
      expect(error).toMatchObject({ status: 404, path: expect.stringContaining('stories/1001') });
    }
  });

  it('rethrows the 404 when the subtype lookup fails too', async () => {
    const { sdp, api, readStory } = setup();
    sdp.respond('GET', 'stories/1001', { error_code: 'platform.entity_not_found' }, 404);
    sdp.respond('GET', 'work_items/1001', { error_code: 'platform.forbidden' }, 403);
    const error = await expectSubtype(api, '1001', 'story', readStory).catch((e: unknown) => e);
    expect(error).toMatchObject({ status: 404, path: expect.stringContaining('stories/1001') });
  });

  it('rethrows other failures without a lookup', async () => {
    const { sdp, api, readStory } = setup();
    sdp.respond('GET', 'stories/1001', { error_code: 'platform.forbidden' }, 403);
    await expect(expectSubtype(api, '1001', 'story', readStory)).rejects.toMatchObject({
      status: 403,
    });
    const boom = new Error('network down');
    await expect(expectSubtype(api, '1001', 'story', () => Promise.reject(boom))).rejects.toBe(
      boom,
    );
    expect(sdp.requests).toHaveLength(1);
  });
});
