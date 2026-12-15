import type { EntityList, RestClient } from '@merito-sdp-amplifiers/sdk';

/** The most child work items loaded in one request. */
export const ITEM_LIMIT = 500;

export interface WorkItem {
  readonly id: string;
  readonly name: string;
  /** story, defect or quality_story. */
  readonly subtype: string;
  readonly phase: string | undefined;
  readonly storyPoints: number | undefined;
}

export interface FeatureGroup {
  readonly id: string;
  readonly name: string;
  readonly items: readonly WorkItem[];
}

export interface FeatureWorkItems {
  readonly features: readonly FeatureGroup[];
  /** True when there were more child work items than one request returns. */
  readonly truncated: boolean;
}

type Ref = { id: string | number; name?: string | null } | null | undefined;

interface FeatureResponse {
  id: string | number;
  name?: string | null;
}

interface WorkItemResponse {
  id: string | number;
  name?: string | null;
  subtype?: string | null;
  phase?: Ref;
  story_points?: number | null;
  parent?: Ref;
}

export function isEntityId(id: string): boolean {
  return /^\d+$/.test(id);
}

/** Loads the selected features and their child stories, defects and quality stories. */
export async function loadWorkItems(
  api: RestClient,
  featureIds: readonly string[],
): Promise<FeatureWorkItems> {
  const bad = featureIds.find((id) => !isEntityId(id));
  if (bad !== undefined) throw new Error(`"${bad}" is not a feature ID`);
  const inList = `{id IN ${featureIds.join(',')}}`;
  const [features, items] = await Promise.all([
    api.get<EntityList<FeatureResponse>>('features', {
      fields: ['id', 'name'],
      query: `"id IN ${featureIds.join(',')}"`,
      limit: featureIds.length,
    }),
    api.get<EntityList<WorkItemResponse>>('work_items', {
      fields: ['id', 'name', 'subtype', 'phase', 'story_points', 'parent'],
      query: `"parent EQ ${inList};subtype IN 'story','defect','quality_story'"`,
      orderBy: 'id',
      limit: ITEM_LIMIT,
    }),
  ]);
  const names = new Map(features.data.map((f) => [String(f.id), f.name ?? `Feature ${f.id}`]));
  const groups = featureIds.map((id) => ({
    id,
    name: names.get(id) ?? `Feature ${id}`,
    items: [] as WorkItem[],
  }));
  const byId = new Map(groups.map((g) => [g.id, g]));
  for (const item of items.data) {
    const group = item.parent ? byId.get(String(item.parent.id)) : undefined;
    group?.items.push({
      id: String(item.id),
      name: item.name ?? `Item ${item.id}`,
      subtype: item.subtype ?? 'work_item',
      phase: item.phase?.name ?? undefined,
      storyPoints: item.story_points ?? undefined,
    });
  }
  return { features: groups, truncated: (items.total_count ?? 0) > items.data.length };
}
