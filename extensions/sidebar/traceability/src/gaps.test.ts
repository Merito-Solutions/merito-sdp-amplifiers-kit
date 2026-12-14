import { beforeEach, describe, expect, it } from 'vitest';
import type { Chain, ChainDefect, ChainTest } from './chain.ts';
import { findGaps } from './gaps.ts';

const test = (id: string, status?: string, runId = `r${id}`): ChainTest => ({
  id,
  name: `Test ${id}`,
  subtype: undefined,
  latestRun: status === undefined ? undefined : { id: runId, status, started: undefined },
});

const defect = (
  id: string,
  phase: string | undefined,
  link: Partial<ChainDefect> = {},
): ChainDefect => ({
  id,
  name: `Defect ${id}`,
  phase,
  severity: undefined,
  testId: undefined,
  runId: undefined,
  linkedToStory: false,
  ...link,
});

const chain = (tests: ChainTest[], defects: ChainDefect[] = []): Chain => ({
  storyId: '1001',
  tests,
  defects,
  runsTruncated: false,
});

const kinds = (c: Chain) => findGaps(c).map((g) => `${g.kind}:${g.entityId}`);

describe('Traceability gaps', () => {
  beforeEach(async ({ annotate }) => {
    await annotate('us#20016', 'work_item');
  });

  it('finds no gaps in a healthy chain', () => {
    expect(findGaps(chain([test('1', 'Passed')], [defect('9', 'Closed')]))).toEqual([]);
  });

  it('flags a story no test covers, and names it', () => {
    expect(findGaps(chain([]))).toEqual([
      {
        kind: 'no-tests',
        entityType: 'story',
        entityId: '1001',
        message: 'No tests cover story 1001',
        action: "Add or link a test from the story's Tests tab.",
      },
    ]);
  });

  it('flags a test that has never run', () => {
    const [gap] = findGaps(chain([test('1')]));
    expect(gap).toMatchObject({ kind: 'never-run', entityType: 'test', entityId: '1' });
    expect(gap?.message).toBe('Test 1 "Test 1" has never run');
  });

  describe('failed runs', () => {
    it('flags a failed latest run with no defect', () => {
      const [gap] = findGaps(chain([test('1', 'Failed')]));
      expect(gap?.kind).toBe('failed-without-defect');
      expect(gap?.message).toBe('Test 1 "Test 1" failed in run r1 and no defect is linked');
    });

    it('accepts a defect on the run, whatever its phase', () => {
      expect(kinds(chain([test('1', 'Failed')], [defect('9', 'Closed', { runId: 'r1' })]))).toEqual(
        [],
      );
    });

    it('accepts an open defect on the test, but not a closed one', () => {
      const open = chain([test('1', 'Failed')], [defect('9', 'Opened', { testId: '1' })]);
      expect(kinds(open)).toEqual(['open-defect:9']);
      const closed = chain([test('1', 'Failed')], [defect('9', 'Closed', { testId: '1' })]);
      expect(kinds(closed)).toEqual(['failed-without-defect:1']);
    });

    it('ignores a defect on another run or test', () => {
      const other = chain(
        [test('1', 'Failed')],
        [defect('9', 'Closed', { runId: 'r2', testId: '2' })],
      );
      expect(kinds(other)).toEqual(['failed-without-defect:1']);
    });

    it('treats passed, skipped and unknown statuses as not failed', () => {
      expect(kinds(chain([test('1', 'Passed'), test('2', 'Skipped'), test('3', '')]))).toEqual([]);
      const noStatus: ChainTest = {
        ...test('4'),
        latestRun: { id: 'r4', status: undefined, started: undefined },
      };
      expect(kinds(chain([noStatus]))).toEqual([]);
    });
  });

  describe('open defects', () => {
    it('flags New, Opened and Fixed defects, and unknown phases', () => {
      const c = chain(
        [test('1', 'Passed')],
        [
          'New',
          'Opened',
          'Fixed',
          undefined,
          'Closed',
          'Proposed Closed',
          'Deferred',
          'Duplicate',
          'Rejected',
        ].map((phase, i) => defect(String(i), phase, { linkedToStory: true })),
      );
      expect(kinds(c)).toEqual([
        'open-defect:0',
        'open-defect:1',
        'open-defect:2',
        'open-defect:3',
      ]);
    });

    it('says what to do next', () => {
      const gaps = findGaps(
        chain([test('1', 'Passed')], [defect('5', 'Fixed'), defect('6', undefined)]),
      );
      expect(gaps.map((g) => [g.message, g.action])).toEqual([
        ['Defect 5 "Defect 5" is still Fixed', 'Verify the fix and close the defect.'],
        [
          'Defect 6 "Defect 6" is still open',
          'Fix the defect, or close it if it no longer applies.',
        ],
      ]);
    });
  });

  it('accepts renamed phases and statuses, ignoring case and spaces', () => {
    const c = chain([test('1', 'Broken ')], [defect('9', 'done')]);
    expect(
      findGaps(c, { settledPhases: ['Done'], failedStatuses: ['broken'] }).map((g) => g.kind),
    ).toEqual(['failed-without-defect']);
  });

  it('lists every gap in order: story, tests, then defects', () => {
    const c = chain(
      [test('1'), test('2', 'Failed')],
      [defect('9', 'New', { linkedToStory: true })],
    );
    expect(kinds(c)).toEqual(['never-run:1', 'failed-without-defect:2', 'open-defect:9']);
  });
});
