/**
 * Loads what the readiness rules need for one story (us#20013): its text, its estimate and how many
 * tests cover it. Reads only.
 */
import { type EntityList, expectSubtype, type RestClient } from '@merito-sdp-amplifiers/sdk';

export interface ReadinessStory {
  readonly id: string;
  readonly name: string;
  /** The description as SDP stores it: HTML, or an empty string when there is none. */
  readonly description: string;
  /** Story points, or undefined when the story has no estimate. */
  readonly storyPoints: number | undefined;
  /** The phase's name when SDP returns it, such as New. */
  readonly phase: string | undefined;
  /** How many tests list this story in their covered_content. */
  readonly testCount: number;
}

interface StoryResponse {
  readonly id: string | number;
  readonly name: string;
  readonly description?: string | null;
  readonly story_points?: number | null;
  readonly phase?: { readonly id: string | number; readonly name?: string } | null;
}

/** Story IDs go into a REST query, so only accept SDP's numeric IDs. */
export function isStoryId(id: string): boolean {
  return /^\d+$/.test(id);
}

export async function loadStory(api: RestClient, id: string): Promise<ReadinessStory> {
  if (!isStoryId(id)) {
    throw new Error(`"${id}" is not a story ID`);
  }
  // SDP can show the panel on defects and quality stories too (defect#19026): say so instead of failing.
  const [story, tests] = await expectSubtype(api, id, 'story', () =>
    Promise.all([
      api.get<StoryResponse>(`stories/${id}`, {
        fields: ['id', 'name', 'description', 'story_points', 'phase'],
      }),
      api.get<EntityList<unknown>>('tests', {
        fields: ['id'],
        query: `"covered_content EQ {id EQ ${id}}"`,
        limit: 1,
      }),
    ]),
  );
  return {
    id: String(story.id),
    name: story.name,
    description: story.description ?? '',
    storyPoints: story.story_points ?? undefined,
    phase: story.phase?.name,
    testCount: tests.total_count ?? tests.data.length,
  };
}
