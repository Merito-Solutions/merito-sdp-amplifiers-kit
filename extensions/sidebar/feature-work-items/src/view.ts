import type { FeatureWorkItems, WorkItem } from './work-items.ts';

export const escapeHtml = (value: string) =>
  value.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

const TYPES: Record<string, { label: string; title: string }> = {
  story: { label: 'US', title: 'User story' },
  defect: { label: 'D', title: 'Defect' },
  quality_story: { label: 'QS', title: 'Quality story' },
};

function renderItem(item: WorkItem): string {
  const type = TYPES[item.subtype] ?? { label: '?', title: item.subtype };
  const points =
    item.storyPoints === undefined ? '' : `<span class="points">${item.storyPoints} pts</span>`;
  const phase = item.phase ? `<span class="phase">${escapeHtml(item.phase)}</span>` : '';
  return `<li class="item ${escapeHtml(item.subtype)}"><span class="type" title="${type.title}">${type.label}</span><button type="button" class="link" data-open="${escapeHtml(item.id)}">${escapeHtml(item.id)}</button><span class="name">${escapeHtml(item.name)}</span>${phase}${points}</li>`;
}

/** A one-line count of what's under the features, such as "3 stories · 1 defect". */
export function summarize(items: readonly WorkItem[]): string {
  const count = (subtype: string, one: string, many: string) => {
    const n = items.filter((i) => i.subtype === subtype).length;
    return n === 0 ? undefined : `${n} ${n === 1 ? one : many}`;
  };
  const parts = [
    count('story', 'story', 'stories'),
    count('defect', 'defect', 'defects'),
    count('quality_story', 'quality story', 'quality stories'),
  ].filter(Boolean);
  return parts.length === 0 ? 'No work items' : parts.join(' · ');
}

export function renderWorkItems(data: FeatureWorkItems): string {
  const all = data.features.flatMap((f) => f.items);
  const groups = data.features
    .map((feature) => {
      const list =
        feature.items.length === 0
          ? '<p class="merito-muted">No work items yet.</p>'
          : `<ul class="items">${feature.items.map(renderItem).join('')}</ul>`;
      return `<section class="feature" aria-label="${escapeHtml(feature.name)}"><h2><button type="button" class="link" data-open="${escapeHtml(feature.id)}">${escapeHtml(feature.id)}</button> ${escapeHtml(feature.name)}</h2>${list}</section>`;
    })
    .join('');
  const truncated = data.truncated
    ? '<p role="status">Only the first work items are shown. Narrow the selection to see all.</p>'
    : '';
  return `<p class="summary"><strong>${all.length}</strong> ${summarize(all)}</p>${truncated}${groups}`;
}
