/**
 * One-click fixes (us#23002). Each fix becomes a single REST change to the story. Fixes run only when the
 * user clicks, and never remove text the story already has.
 */
import type { RestClient } from '@merito-sdp-amplifiers/sdk';
import { isStoryId, type ReadinessStory } from './story.ts';

/** Appended to the description: a heading and one empty criterion for the user to fill in. */
export const CRITERIA_TEMPLATE =
  '<p><strong>Acceptance criteria</strong></p><ul><li>&nbsp;</li></ul>';

/** The largest estimate the panel accepts. */
export const MAX_STORY_POINTS = 999;

export type Fix =
  | { readonly kind: 'criteria' }
  /** The text the user typed in the story points box. */
  | { readonly kind: 'estimate'; readonly points: string };

export type StoryChange = { readonly description: string } | { readonly story_points: number };

/** Parses a whole number of story points from 1 to MAX_STORY_POINTS, or returns undefined. */
export function parsePoints(text: string): number | undefined {
  const trimmed = text.trim();
  if (!/^\d+$/.test(trimmed)) return undefined;
  const points = Number(trimmed);
  return points >= 1 && points <= MAX_STORY_POINTS ? points : undefined;
}

/** The change a fix makes to the story. Throws a readable error for an invalid estimate. */
export function changeFor(story: ReadinessStory, fix: Fix): StoryChange {
  if (fix.kind === 'criteria') {
    return { description: story.description + CRITERIA_TEMPLATE };
  }
  const points = parsePoints(fix.points);
  if (points === undefined) {
    throw new Error(`Enter a whole number of story points from 1 to ${MAX_STORY_POINTS}`);
  }
  return { story_points: points };
}

/** Saves the change with PUT, which the REST client sends with the XSRF header. */
export async function saveChange(api: RestClient, id: string, change: StoryChange): Promise<void> {
  if (!isStoryId(id)) {
    throw new Error(`"${id}" is not a story ID`);
  }
  await api.put(`stories/${id}`, change);
}
