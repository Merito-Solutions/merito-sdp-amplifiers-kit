/**
 * Loads a story's traceability chain (us#19014): the tests that cover it, each test's latest run, and the
 * defects linked to the story, its tests or those runs. Reads only, in at most four requests whatever
 * the number of tests.
 */
import { type EntityList, expectSubtype, type RestClient } from '@merito-sdp-amplifiers/sdk';

/** The most tests the panel reads. */
export const TEST_LIMIT = 500;
/** Runs are read newest first, up to this many, to find each test's latest run. */
export const RUN_LIMIT = 500;
/** The most defects the panel reads. */
export const DEFECT_LIMIT = 500;

export interface ChainRun {
  readonly id: string;
  /** The run's status name, such as Passed or Failed. */
  readonly status: string | undefined;
  /** When the run started, as SDP sends it. */
  readonly started: string | undefined;
}

export interface ChainTest {
  readonly id: string;
  readonly name: string;
  readonly subtype: string | undefined;
  /** The newest run SDP returned for the test, or undefined when it has never run. */
  readonly latestRun: ChainRun | undefined;
}

export interface ChainDefect {
  readonly id: string;
  readonly name: string;
  readonly phase: string | undefined;
  readonly severity: string | undefined;
  readonly testId: string | undefined;
  readonly runId: string | undefined;
  /** True when the story's own defects field lists it. */
  readonly linkedToStory: boolean;
}

export interface Chain {
  readonly storyId: string;
  readonly tests: readonly ChainTest[];
  readonly defects: readonly ChainDefect[];
  /** True when more runs exist than were read, so some latest runs may be missing. */
  readonly runsTruncated: boolean;
}

interface Ref {
  readonly id: string | number;
  readonly name?: string;
}
type MaybeRef = Ref | null | undefined;

interface TestResponse {
  readonly id: string | number;
  readonly name: string;
  readonly subtype?: string;
}
interface RunResponse {
  readonly id: string | number;
  readonly status?: MaybeRef;
  readonly started?: string | null;
  readonly test?: MaybeRef;
}
interface DefectResponse {
  readonly id: string | number;
  readonly name: string;
  readonly phase?: MaybeRef;
  readonly severity?: MaybeRef;
  readonly test?: MaybeRef;
  readonly run?: MaybeRef;
}
interface StoryDefectsResponse {
  readonly defects?: { readonly data?: readonly Ref[] } | null;
}

const idOf = (ref: MaybeRef) => (ref ? String(ref.id) : undefined);
const nameOf = (ref: MaybeRef) => ref?.name ?? undefined;
const inList = (ids: readonly string[]) => `{id IN ${ids.join(',')}}`;

/** Story IDs go into REST queries, so only accept SDP's numeric IDs. */
export function isEntityId(id: string): boolean {
  return /^\d+$/.test(id);
}

export async function loadChain(api: RestClient, storyId: string): Promise<Chain> {
  if (!isEntityId(storyId)) {
    throw new Error(`"${storyId}" is not a story ID`);
  }

  // SDP can show the panel on defects and quality stories too (defect#19026): say so instead of failing.
  const [testList, story] = await expectSubtype(api, storyId, 'story', () =>
    Promise.all([
      api.get<EntityList<TestResponse>>('tests', {
        fields: ['id', 'name', 'subtype'],
        query: `"covered_content EQ {id EQ ${storyId}}"`,
        orderBy: 'id',
        limit: TEST_LIMIT,
      }),
      api.get<StoryDefectsResponse>(`stories/${storyId}`, { fields: ['id', 'defects'] }),
    ]),
  );
  const testIds = testList.data.map((t) => String(t.id));
  const storyDefectIds = (story.defects?.data ?? []).map((d) => String(d.id));

  const latest = new Map<string, ChainRun>();
  let runsTruncated = false;
  if (testIds.length > 0) {
    const runs = await api.get<EntityList<RunResponse>>('runs', {
      fields: ['id', 'status', 'started', 'test'],
      query: `"test EQ ${inList(testIds)}"`,
      orderBy: '-started',
      limit: RUN_LIMIT,
    });
    runsTruncated = (runs.total_count ?? 0) > runs.data.length;
    for (const run of runs.data) {
      const testId = idOf(run.test);
      if (testId && !latest.has(testId)) {
        latest.set(testId, {
          id: String(run.id),
          status: nameOf(run.status),
          started: run.started ?? undefined,
        });
      }
    }
  }

  const runIds = [...latest.values()].map((r) => r.id);
  const clauses = [
    testIds.length > 0 ? `test EQ ${inList(testIds)}` : undefined,
    runIds.length > 0 ? `run EQ ${inList(runIds)}` : undefined,
    storyDefectIds.length > 0 ? `id IN ${storyDefectIds.join(',')}` : undefined,
  ].filter((clause) => clause !== undefined);
  const defects =
    clauses.length === 0
      ? []
      : (
          await api.get<EntityList<DefectResponse>>('defects', {
            fields: ['id', 'name', 'phase', 'severity', 'test', 'run'],
            query: `"${clauses.map((c) => `(${c})`).join('||')}"`,
            orderBy: 'id',
            limit: DEFECT_LIMIT,
          })
        ).data;

  return {
    storyId,
    tests: testList.data.map((t) => ({
      id: String(t.id),
      name: t.name,
      subtype: t.subtype,
      latestRun: latest.get(String(t.id)),
    })),
    defects: defects.map((d) => ({
      id: String(d.id),
      name: d.name,
      phase: nameOf(d.phase),
      severity: nameOf(d.severity),
      testId: idOf(d.test),
      runId: idOf(d.run),
      linkedToStory: storyDefectIds.includes(String(d.id)),
    })),
    runsTruncated,
  };
}
