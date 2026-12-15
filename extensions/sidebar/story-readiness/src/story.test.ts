import { restClientFromContext, WrongSubtypeError } from '@merito-sdp-amplifiers/sdk';
import { createMockSdp } from '@merito-sdp-amplifiers/sdk/testing';
import { beforeEach, describe, expect, it } from 'vitest';
import { isStoryId, loadStory } from './story.ts';

function setup() {
  const sdp = createMockSdp({ entityIds: ['1001'], entityType: 'story' });
  return { sdp, api: restClientFromContext(sdp.context, { fetch: sdp.fetch }) };
}

describe('Story Readiness loading', () => {
  beforeEach(async ({ annotate }) => {
    await annotate('us#20013', 'work_item');
  });

  it('reads the story and counts the tests that cover it, without writing', async () => {
    const { sdp, api } = setup();
    sdp.respond('GET', 'stories/1001', {
      id: 1001,
      name: 'Login works',
      description: '<p>As a user…</p>',
      story_points: 3,
      phase: { type: 'phase', id: 'phase.story.new', name: 'New' },
    });
    sdp.respond('GET', 'tests', { data: [{ id: '7' }], total_count: 4 });

    await expect(loadStory(api, '1001')).resolves.toEqual({
      id: '1001',
      name: 'Login works',
      description: '<p>As a user…</p>',
      storyPoints: 3,
      phase: 'New',
      testCount: 4,
    });

    const [story, tests] = sdp.requests;
    expect(story?.path).toBe('stories/1001?fields=id%2Cname%2Cdescription%2Cstory_points%2Cphase');
    const search = new URLSearchParams(tests?.path.split('?')[1]);
    expect(search.get('query')).toBe('"covered_content EQ {id EQ 1001}"');
    expect(search.get('limit')).toBe('1');
    expect(sdp.requests.every((r) => r.method === 'GET')).toBe(true);
  });

  it('fills in missing values', async () => {
    const { sdp, api } = setup();
    sdp.respond('GET', 'stories/1001', {
      id: '1001',
      name: 'Empty',
      description: null,
      story_points: null,
      phase: { id: 'phase.story.new' },
    });
    sdp.respond('GET', 'tests', { data: [] });

    await expect(loadStory(api, '1001')).resolves.toMatchObject({
      description: '',
      storyPoints: undefined,
      phase: undefined,
      testCount: 0,
    });
  });

  it('counts the returned tests when SDP sends no total', async () => {
    const { sdp, api } = setup();
    sdp.respond('GET', 'stories/1001', { id: '1001', name: 'x' });
    sdp.respond('GET', 'tests', { data: [{ id: '7' }] });
    await expect(loadStory(api, '1001')).resolves.toMatchObject({ testCount: 1, phase: undefined });
  });

  it('refuses IDs that are not numeric, before calling SDP', async () => {
    const { sdp, api } = setup();
    expect(isStoryId('1001')).toBe(true);
    expect(isStoryId('1} || id GT {0')).toBe(false);
    await expect(loadStory(api, '1} || id GT {0')).rejects.toThrow('is not a story ID');
    expect(sdp.requests).toHaveLength(0);
  });
});

describe('Story Readiness loading on other work items', () => {
  beforeEach(async ({ annotate }) => {
    await annotate('defect#19026', 'work_item');
  });

  it('reports a defect as not a story, reading only', async () => {
    const { sdp, api } = setup();
    sdp.respond('GET', 'tests', { data: [] });
    sdp.respond('GET', 'stories/2002', { error_code: 'platform.entity_not_found' }, 404);
    sdp.respond('GET', 'work_items/2002', { id: '2002', subtype: 'defect' });
    await expect(loadStory(api, '2002')).rejects.toBeInstanceOf(WrongSubtypeError);
    expect(sdp.requests.some((r) => r.path === 'work_items/2002?fields=subtype')).toBe(true);
    expect(sdp.requests.every((r) => r.method === 'GET')).toBe(true);
  });
});
