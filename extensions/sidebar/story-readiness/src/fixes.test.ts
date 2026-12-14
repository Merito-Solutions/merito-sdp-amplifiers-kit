import { restClientFromContext } from '@merito-sdp-amplifiers/sdk';
import { createMockSdp } from '@merito-sdp-amplifiers/sdk/testing';
import { beforeEach, describe, expect, it } from 'vitest';
import { CRITERIA_TEMPLATE, changeFor, parsePoints, saveChange } from './fixes.ts';
import { checkReadiness } from './rules.ts';
import type { ReadinessStory } from './story.ts';

const story: ReadinessStory = {
  id: '1001',
  name: 'x',
  description: '<p>Keep this text.</p>',
  storyPoints: undefined,
  phase: undefined,
  testCount: 0,
};

describe('Story Readiness fixes', () => {
  beforeEach(async ({ annotate }) => {
    await annotate('us#23002', 'work_item');
  });

  it('appends the criteria template and keeps the existing description', () => {
    expect(changeFor(story, { kind: 'criteria' })).toEqual({
      description: `<p>Keep this text.</p>${CRITERIA_TEMPLATE}`,
    });
  });

  it('adds a heading the rules recognize, which still fails until a criterion is written', () => {
    const fixed = { ...story, description: `${story.description}${CRITERIA_TEMPLATE}` };
    const rule = checkReadiness(fixed).results.find((r) => r.id === 'acceptance-criteria');
    expect(rule?.passed).toBe(false);
    const written = fixed.description.replace('&nbsp;', 'Shows the export');
    const after = checkReadiness({ ...story, description: written });
    expect(after.results.find((r) => r.id === 'acceptance-criteria')?.passed).toBe(true);
  });

  it('accepts whole story points from 1 to 999', () => {
    expect(parsePoints('1')).toBe(1);
    expect(parsePoints(' 13 ')).toBe(13);
    expect(parsePoints('999')).toBe(999);
    for (const bad of ['', '0', '1000', '-3', '2.5', '1e2', 'five']) {
      expect(parsePoints(bad)).toBeUndefined();
    }
    expect(changeFor(story, { kind: 'estimate', points: '8' })).toEqual({ story_points: 8 });
    expect(() => changeFor(story, { kind: 'estimate', points: '0' })).toThrow('from 1 to 999');
  });

  it('saves with PUT and the XSRF header', async () => {
    const sdp = createMockSdp({ entityIds: ['1001'] });
    const api = restClientFromContext(sdp.context, { fetch: sdp.fetch });
    sdp.respond('PUT', 'stories/1001', { id: '1001' });
    await saveChange(api, '1001', { story_points: 3 });
    expect(sdp.requests).toEqual([
      expect.objectContaining({
        method: 'PUT',
        path: 'stories/1001',
        body: { story_points: 3 },
        headers: expect.objectContaining({ 'XSRF-HEADER': 'test-xsrf-token' }),
      }),
    ]);
  });

  it('refuses IDs that are not numeric', async () => {
    const sdp = createMockSdp();
    const api = restClientFromContext(sdp.context, { fetch: sdp.fetch });
    await expect(saveChange(api, '../x', { story_points: 1 })).rejects.toThrow('not a story ID');
    expect(sdp.requests).toHaveLength(0);
  });
});
