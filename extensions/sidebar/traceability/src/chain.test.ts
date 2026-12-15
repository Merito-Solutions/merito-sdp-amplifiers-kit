import { restClientFromContext, WrongSubtypeError } from '@merito-sdp-amplifiers/sdk';
import { createMockSdp } from '@merito-sdp-amplifiers/sdk/testing';
import { beforeEach, describe, expect, it } from 'vitest';
import { isEntityId, loadChain, RUN_LIMIT } from './chain.ts';

function setup() {
  const sdp = createMockSdp({ entityIds: ['1001'], entityType: 'story' });
  return { sdp, api: restClientFromContext(sdp.context, { fetch: sdp.fetch }) };
}

const queryOf = (path: string | undefined) => new URLSearchParams(path?.split('?')[1]);
const ref = (id: number, name?: string) => ({ type: 'x', id, ...(name ? { name } : {}) });

describe('Traceability loading', () => {
  beforeEach(async ({ annotate }) => {
    await annotate('us#19014', 'work_item');
  });

  it('loads tests, their latest runs and linked defects in four GET requests', async () => {
    const { sdp, api } = setup();
    sdp.respond('GET', 'tests', {
      data: [
        { id: 11, name: 'Login passes', subtype: 'test_automated' },
        { id: 12, name: 'Login fails', subtype: 'test_manual' },
        { id: 13, name: 'Never run' },
      ],
    });
    sdp.respond('GET', 'stories/1001', { id: '1001', defects: { data: [ref(900)] } });
    sdp.respond('GET', 'runs', {
      data: [
        { id: 102, status: ref(1, 'Failed'), started: '2026-12-14T10:00:00Z', test: ref(12) },
        { id: 101, status: ref(1, 'Passed'), started: '2026-12-13T10:00:00Z', test: ref(11) },
        { id: 100, status: ref(1, 'Passed'), started: '2026-12-12T10:00:00Z', test: ref(12) },
      ],
      total_count: 3,
    });
    sdp.respond('GET', 'defects', {
      data: [
        { id: 900, name: 'Story defect', phase: ref(1, 'New'), severity: ref(2, 'High') },
        { id: 901, name: 'Run defect', phase: ref(1, 'Opened'), test: ref(12), run: ref(102) },
      ],
    });

    const chain = await loadChain(api, '1001');

    expect(chain.runsTruncated).toBe(false);
    expect(chain.tests).toEqual([
      {
        id: '11',
        name: 'Login passes',
        subtype: 'test_automated',
        latestRun: { id: '101', status: 'Passed', started: '2026-12-13T10:00:00Z' },
      },
      {
        id: '12',
        name: 'Login fails',
        subtype: 'test_manual',
        latestRun: { id: '102', status: 'Failed', started: '2026-12-14T10:00:00Z' },
      },
      { id: '13', name: 'Never run', subtype: undefined, latestRun: undefined },
    ]);
    expect(chain.defects).toEqual([
      {
        id: '900',
        name: 'Story defect',
        phase: 'New',
        severity: 'High',
        testId: undefined,
        runId: undefined,
        linkedToStory: true,
      },
      {
        id: '901',
        name: 'Run defect',
        phase: 'Opened',
        severity: undefined,
        testId: '12',
        runId: '102',
        linkedToStory: false,
      },
    ]);

    expect(sdp.requests.map((r) => r.method)).toEqual(['GET', 'GET', 'GET', 'GET']);
    const [tests, , runs, defects] = sdp.requests;
    expect(queryOf(tests?.path).get('query')).toBe('"covered_content EQ {id EQ 1001}"');
    expect(queryOf(runs?.path).get('query')).toBe('"test EQ {id IN 11,12,13}"');
    expect(queryOf(runs?.path).get('order_by')).toBe('-started');
    expect(queryOf(runs?.path).get('limit')).toBe(String(RUN_LIMIT));
    expect(queryOf(defects?.path).get('query')).toBe(
      '"(test EQ {id IN 11,12,13})||(run EQ {id IN 102,101})||(id IN 900)"',
    );
  });

  it('skips the runs and defects requests when nothing is linked', async () => {
    const { sdp, api } = setup();
    sdp.respond('GET', 'tests', { data: [] });
    sdp.respond('GET', 'stories/1001', { id: '1001', defects: null });
    const chain = await loadChain(api, '1001');
    expect(chain).toEqual({ storyId: '1001', tests: [], defects: [], runsTruncated: false });
    expect(sdp.requests).toHaveLength(2);
  });

  it('reads story defects even when no tests cover the story', async () => {
    const { sdp, api } = setup();
    sdp.respond('GET', 'tests', { data: [] });
    sdp.respond('GET', 'stories/1001', { id: '1001', defects: { data: [ref(5)] } });
    sdp.respond('GET', 'defects', { data: [{ id: 5, name: 'x', phase: null }] });
    const chain = await loadChain(api, '1001');
    expect(chain.defects[0]).toMatchObject({ id: '5', phase: undefined, linkedToStory: true });
    expect(queryOf(sdp.requests[2]?.path).get('query')).toBe('"(id IN 5)"');
  });

  it('flags runs it could not read, and handles runs without a test or status', async () => {
    const { sdp, api } = setup();
    sdp.respond('GET', 'tests', { data: [{ id: 11, name: 't' }] });
    sdp.respond('GET', 'stories/1001', { id: '1001' });
    sdp.respond('GET', 'runs', {
      data: [
        { id: 1, test: null },
        { id: 2, test: ref(11), started: null },
      ],
      total_count: 900,
    });
    sdp.respond('GET', 'defects', { data: [] });
    const chain = await loadChain(api, '1001');
    expect(chain.runsTruncated).toBe(true);
    expect(chain.tests[0]?.latestRun).toEqual({ id: '2', status: undefined, started: undefined });
  });

  it('treats a missing total as complete', async () => {
    const { sdp, api } = setup();
    sdp.respond('GET', 'tests', { data: [{ id: 11, name: 't' }] });
    sdp.respond('GET', 'stories/1001', { id: '1001' });
    sdp.respond('GET', 'runs', { data: [] });
    sdp.respond('GET', 'defects', { data: [] });
    expect((await loadChain(api, '1001')).runsTruncated).toBe(false);
    expect(queryOf(sdp.requests[3]?.path).get('query')).toBe('"(test EQ {id IN 11})"');
  });

  it('refuses IDs that are not numeric, before calling SDP', async () => {
    const { sdp, api } = setup();
    expect(isEntityId('42')).toBe(true);
    await expect(loadChain(api, '1}||{id GT 0')).rejects.toThrow('is not a story ID');
    expect(sdp.requests).toHaveLength(0);
  });
});

describe('Traceability loading on other work items', () => {
  beforeEach(async ({ annotate }) => {
    await annotate('defect#19026', 'work_item');
  });

  it('reports a defect as not a story, reading only', async () => {
    const { sdp, api } = setup();
    sdp.respond('GET', 'tests', { data: [] });
    sdp.respond('GET', 'stories/2002', { error_code: 'platform.entity_not_found' }, 404);
    sdp.respond('GET', 'work_items/2002', { id: '2002', subtype: 'defect' });
    await expect(loadChain(api, '2002')).rejects.toBeInstanceOf(WrongSubtypeError);
    expect(sdp.requests.some((r) => r.path === 'work_items/2002?fields=subtype')).toBe(true);
    expect(sdp.requests.every((r) => r.method === 'GET')).toBe(true);
  });
});
