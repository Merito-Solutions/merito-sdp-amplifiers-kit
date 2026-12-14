/**
 * Finds the gaps in a story's traceability chain (us#20016). Pure: works on a loaded Chain.
 *
 * Phase and status names are SDP's defaults (workspace 7001 lists the same). A workspace that renames
 * them can pass its own names.
 */
import type { Chain, ChainDefect, ChainTest } from './chain.ts';

export type GapKind = 'no-tests' | 'never-run' | 'failed-without-defect' | 'open-defect';

export interface Gap {
  readonly kind: GapKind;
  /** What the gap is about. */
  readonly entityType: 'story' | 'test' | 'defect';
  readonly entityId: string;
  /** What's wrong, naming the entity. */
  readonly message: string;
  /** What to do next. */
  readonly action: string;
}

export interface GapOptions {
  /** Defect phases that need no more work. Any other phase is open. */
  readonly settledPhases?: readonly string[];
  /** Run statuses that count as a failure. */
  readonly failedStatuses?: readonly string[];
}

/** Closed, or decided not to fix now: these defects aren't gaps. New, Opened and Fixed are. */
export const DEFAULT_SETTLED_PHASES = [
  'Closed',
  'Proposed Closed',
  'Deferred',
  'Duplicate',
  'Rejected',
] as const;
export const DEFAULT_FAILED_STATUSES = ['Failed'] as const;

const fold = (value: string) => value.trim().toLowerCase();

export function findGaps(chain: Chain, options: GapOptions = {}): Gap[] {
  const settled = new Set((options.settledPhases ?? DEFAULT_SETTLED_PHASES).map(fold));
  const failed = new Set((options.failedStatuses ?? DEFAULT_FAILED_STATUSES).map(fold));
  const isOpen = (defect: ChainDefect) => !settled.has(fold(defect.phase ?? ''));
  const gaps: Gap[] = [];

  if (chain.tests.length === 0) {
    gaps.push({
      kind: 'no-tests',
      entityType: 'story',
      entityId: chain.storyId,
      message: `No tests cover story ${chain.storyId}`,
      action: "Add or link a test from the story's Tests tab.",
    });
  }

  const hasDefectFor = (test: ChainTest, runId: string) =>
    chain.defects.some((d) => d.runId === runId || (d.testId === test.id && isOpen(d)));

  for (const test of chain.tests) {
    const run = test.latestRun;
    if (!run) {
      gaps.push({
        kind: 'never-run',
        entityType: 'test',
        entityId: test.id,
        message: `Test ${test.id} "${test.name}" has never run`,
        action: 'Run the test, or plan it into a test suite.',
      });
    } else if (failed.has(fold(run.status ?? '')) && !hasDefectFor(test, run.id)) {
      gaps.push({
        kind: 'failed-without-defect',
        entityType: 'test',
        entityId: test.id,
        message: `Test ${test.id} "${test.name}" failed in run ${run.id} and no defect is linked`,
        action: 'Open a defect from the failed run, or re-run the test if the failure was noise.',
      });
    }
  }

  for (const defect of chain.defects) {
    if (isOpen(defect)) {
      gaps.push({
        kind: 'open-defect',
        entityType: 'defect',
        entityId: defect.id,
        message: `Defect ${defect.id} "${defect.name}" is still ${defect.phase ?? 'open'}`,
        action:
          fold(defect.phase ?? '') === 'fixed'
            ? 'Verify the fix and close the defect.'
            : 'Fix the defect, or close it if it no longer applies.',
      });
    }
  }
  return gaps;
}
