import { restClientFromContext } from '@merito-sdp-amplifiers/sdk';
import { createMockSdp } from '@merito-sdp-amplifiers/sdk/testing';
import { beforeEach, describe, expect, it } from 'vitest';
import { ITEM_LIMIT, isEntityId, loadWorkItems } from './work-items.ts';

function setup() {
  const sdp = createMockSdp({ entityIds: ['10', '20'], entityType: 'feature' });
  return { sdp, api: restClientFromContext(sdp.context, { fetch: sdp.fetch }) };
}
const queryOf = (path: string | undefined) => new URLSearchParams(path?.split('?')[1]);

describe('Feature Work Items loading', () => {
  beforeEach(async ({ annotate }) => {
    await annotate('us#19008', 'work_item');
  });

  it('loads the features and their child stories, defects and quality stories', async () => {
    const { sdp, api } = setup();
    sdp.respond('GET', 'features', {
      data: [
        { id: 10, name: 'Checkout' },
        { id: 20, name: null },
      ],
    });
    sdp.respond('GET', 'work_items', {
      data: [
        {
          id: 101,
          name: 'Pay by card',
          subtype: 'story',
          phase: { id: 1, name: 'New' },
          story_points: 3,
          parent: { id: 10 },
        },
        {
          id: 102,
          name: null,
          subtype: 'defect',
          phase: null,
          story_points: null,
          parent: { id: 10 },
        },
        { id: 201, name: 'Load test', subtype: 'quality_story', parent: { id: 20 } },
        { id: 999, name: 'Orphan', subtype: 'story', parent: null },
        { id: 998, name: 'Other feature', subtype: 'story', parent: { id: 77 } },
        { id: 997, name: 'No subtype', parent: { id: 20 } },
      ],
      total_count: 6,
    });
    const result = await loadWorkItems(api, ['10', '20']);
    expect(result.truncated).toBe(false);
    expect(result.features.map((f) => [f.id, f.name, f.items.map((i) => i.id)])).toEqual([
      ['10', 'Checkout', ['101', '102']],
      ['20', 'Feature 20', ['201', '997']],
    ]);
    expect(result.features[0]?.items).toEqual([
      { id: '101', name: 'Pay by card', subtype: 'story', phase: 'New', storyPoints: 3 },
      { id: '102', name: 'Item 102', subtype: 'defect', phase: undefined, storyPoints: undefined },
    ]);
    expect(result.features[1]?.items[1]?.subtype).toBe('work_item');
    const [features, items] = sdp.requests;
    expect(queryOf(features?.path).get('query')).toBe('"id IN 10,20"');
    expect(queryOf(items?.path).get('query')).toBe(
      `"parent EQ {id IN 10,20};subtype IN 'story','defect','quality_story'"`,
    );
    expect(queryOf(items?.path).get('limit')).toBe(String(ITEM_LIMIT));
  });

  it('names features it could not read and flags truncated results', async () => {
    const { sdp, api } = setup();
    sdp.respond('GET', 'features', { data: [] });
    sdp.respond('GET', 'work_items', { data: [], total_count: 900 });
    const result = await loadWorkItems(api, ['10']);
    expect(result.features).toEqual([{ id: '10', name: 'Feature 10', items: [] }]);
    expect(result.truncated).toBe(true);
  });

  it('treats a missing total count as complete', async () => {
    const { sdp, api } = setup();
    sdp.respond('GET', 'features', { data: [] });
    sdp.respond('GET', 'work_items', { data: [] });
    expect((await loadWorkItems(api, ['10'])).truncated).toBe(false);
  });

  it('refuses IDs that are not numbers, before calling SDP', async () => {
    const { sdp, api } = setup();
    await expect(loadWorkItems(api, ['10', '1) OR (1'])).rejects.toThrow(
      '"1) OR (1" is not a feature ID',
    );
    expect(sdp.requests).toHaveLength(0);
    expect(isEntityId('42')).toBe(true);
  });
});
