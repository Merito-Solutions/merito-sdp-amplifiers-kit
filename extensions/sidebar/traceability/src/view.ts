/**
 * Renders a story's chain (us#22011): gaps first, then the story, each test with its latest run, and the
 * defects under the run, test or story they belong to. Every item links to its page in SDP.
 */
import type { AmplifierContext } from '@merito-sdp-amplifiers/sdk';
import type { Chain, ChainDefect, ChainTest } from './chain.ts';
import { findGaps, type Gap } from './gaps.ts';

export const escapeHtml = (value: string) =>
  value.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

export type LinkType = 'work_item' | 'test' | 'run';

/** Builds a link to an entity's page in SDP, or undefined when the URL tokens are missing. */
export type EntityLink = (type: LinkType, id: string) => string | undefined;

/** Links use SDP's entity-navigation page, which opens any entity by type and ID. */
export function entityLinks(context: AmplifierContext): EntityLink {
  const { octaneUrl, sharedSpace, workspace } = context;
  return (type, id) => {
    if (!octaneUrl || !sharedSpace || !workspace) return undefined;
    const search = new URLSearchParams({ p: `${sharedSpace}/${workspace}`, entityType: type, id });
    return `${octaneUrl}/ui/entity-navigation?${search}`;
  };
}

/** The date part of an ISO date-time, or the value as SDP sent it. */
export function shortDate(value: string): string {
  return /^\d{4}-\d{2}-\d{2}T/.test(value) ? value.slice(0, 10) : value;
}

const statusClass = (status: string) => `status-${status.toLowerCase().replace(/[^a-z]+/g, '-')}`;

function label(link: EntityLink, type: LinkType, id: string, text: string): string {
  const href = link(type, id);
  const body = escapeHtml(text);
  return href
    ? `<a href="${escapeHtml(href)}" target="_blank" rel="noopener noreferrer">${body}</a>`
    : body;
}

function flags(gaps: readonly Gap[], type: Gap['entityType'], id: string): string {
  const matching = gaps.filter((g) => g.entityType === type && g.entityId === id);
  return matching
    .map((g) => ` <span class="gap-flag" title="${escapeHtml(g.message)}">Gap</span>`)
    .join('');
}

function renderDefects(defects: readonly ChainDefect[], gaps: readonly Gap[], link: EntityLink) {
  if (defects.length === 0) return '';
  const items = defects
    .map((d) => {
      const phase = d.phase ?? 'Unknown phase';
      return `<li class="defect">${label(link, 'work_item', d.id, `Defect ${d.id}: ${d.name}`)} <span class="status">${escapeHtml(phase)}</span>${flags(gaps, 'defect', d.id)}</li>`;
    })
    .join('');
  return `<ul>${items}</ul>`;
}

function renderTest(
  test: ChainTest,
  defects: readonly ChainDefect[],
  gaps: readonly Gap[],
  link: EntityLink,
): string {
  const run = test.latestRun;
  const runDefects = run ? defects.filter((d) => d.runId === run.id) : [];
  const testDefects = defects.filter((d) => d.testId === test.id && !runDefects.includes(d));
  const runItem = run
    ? `<ul><li class="run">${label(link, 'run', run.id, `Latest run ${run.id}`)} <span class="status ${statusClass(run.status ?? 'unknown')}">${escapeHtml(run.status ?? 'Unknown status')}</span>${run.started ? ` <span class="date">${escapeHtml(shortDate(run.started))}</span>` : ''}${renderDefects(runDefects, gaps, link)}</li></ul>`
    : '<ul><li class="run status-none">No runs</li></ul>';
  return `<li class="test">${label(link, 'test', test.id, `Test ${test.id}: ${test.name}`)}${flags(gaps, 'test', test.id)}${runItem}${renderDefects(testDefects, gaps, link)}</li>`;
}

export function renderChain(chain: Chain, link: EntityLink): string {
  const gaps = findGaps(chain);
  const gapList =
    gaps.length === 0
      ? '<p class="no-gaps"><strong>No gaps</strong></p>'
      : `<section class="gaps" aria-label="Gaps"><h2>${gaps.length} ${gaps.length === 1 ? 'gap' : 'gaps'}</h2><ul>${gaps
          .map(
            (g) =>
              `<li>${escapeHtml(g.message)}. <span class="action">${escapeHtml(g.action)}</span></li>`,
          )
          .join('')}</ul></section>`;

  const placed = new Set<ChainDefect>();
  const tests = chain.tests
    .map((t) => {
      const runId = t.latestRun?.id;
      const mine = chain.defects.filter(
        (d) => d.testId === t.id || (runId !== undefined && d.runId === runId),
      );
      for (const d of mine) placed.add(d);
      return renderTest(t, mine, gaps, link);
    })
    .join('');
  const storyDefects = chain.defects.filter((d) => !placed.has(d));
  const truncated = chain.runsTruncated
    ? '<p role="status">Some latest runs may be missing: the story has more runs than the panel reads.</p>'
    : '';

  return `${gapList}${truncated}<ul class="chain"><li class="story">${label(link, 'work_item', chain.storyId, `Story ${chain.storyId}`)}${flags(gaps, 'story', chain.storyId)}${
    tests ? `<ul>${tests}</ul>` : ''
  }${renderDefects(storyDefects, gaps, link)}</li></ul>`;
}
