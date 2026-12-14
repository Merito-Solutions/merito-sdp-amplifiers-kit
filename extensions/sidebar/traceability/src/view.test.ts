import { parseContext } from '@merito-sdp-amplifiers/sdk';
import { createMockSdp } from '@merito-sdp-amplifiers/sdk/testing';
import { beforeEach, describe, expect, it } from 'vitest';
import type { Chain, ChainDefect, ChainTest } from './chain.ts';
import { entityLinks, renderChain, shortDate } from './view.ts';

const noLinks = () => undefined;

const test = (id: string, run?: Partial<NonNullable<ChainTest['latestRun']>>): ChainTest => ({
  id,
  name: `Test ${id}`,
  subtype: undefined,
  latestRun: run ? { id: `r${id}`, status: 'Passed', started: undefined, ...run } : undefined,
});

const defect = (id: string, link: Partial<ChainDefect> = {}): ChainDefect => ({
  id,
  name: `Defect ${id}`,
  phase: 'Closed',
  severity: undefined,
  testId: undefined,
  runId: undefined,
  linkedToStory: false,
  ...link,
});

const chain = (tests: ChainTest[], defects: ChainDefect[] = [], runsTruncated = false): Chain => ({
  storyId: '1001',
  tests,
  defects,
  runsTruncated,
});

describe('Traceability chain view', () => {
  beforeEach(async ({ annotate }) => {
    await annotate('us#22011', 'work_item');
  });

  it('shows the story, each test with its latest run status and date, as nested lists', () => {
    const html = renderChain(
      chain([test('1', { status: 'Passed', started: '2026-12-14T19:34:33Z' })]),
      noLinks,
    );
    expect(html).toContain('<p class="no-gaps"><strong>No gaps</strong></p>');
    expect(html).toContain(
      '<ul class="chain"><li class="story">Story 1001<ul><li class="test">Test 1: Test 1<ul><li class="run">Latest run r1 <span class="status status-passed">Passed</span> <span class="date">2026-12-14</span></li></ul></li></ul></li></ul>',
    );
  });

  it('places defects under their run, then their test, then the story', () => {
    const html = renderChain(
      chain(
        [test('1', { status: 'Failed' }), test('2')],
        [
          defect('7', { runId: 'r1', testId: '1' }),
          defect('8', { testId: '2' }),
          defect('9', { linkedToStory: true }),
        ],
      ),
      noLinks,
    );
    expect(html).toContain(
      '<li class="run">Latest run r1 <span class="status status-failed">Failed</span><ul><li class="defect">Defect 7: Defect 7 <span class="status">Closed</span></li></ul></li>',
    );
    expect(html).toContain(
      '<li class="run status-none">No runs</li></ul><ul><li class="defect">Defect 8: Defect 8',
    );
    expect(html).toMatch(
      /<\/ul><ul><li class="defect">Defect 9: Defect 9 .*<\/li><\/ul><\/li><\/ul>$/,
    );
  });

  it('shows a story defect under the story when a test has never run', () => {
    const html = renderChain(chain([test('1')], [defect('9', { linkedToStory: true })]), noLinks);
    expect(html).toContain('No runs</li></ul></li></ul><ul><li class="defect">Defect 9: Defect 9');
  });

  it('lists the gaps at the top with a count, and flags each item in text', () => {
    const html = renderChain(
      chain([test('1'), test('2', { status: 'Failed' })], [defect('9', { phase: 'New' })]),
      noLinks,
    );
    expect(html).toContain('<section class="gaps" aria-label="Gaps"><h2>3 gaps</h2>');
    expect(html).toContain(
      '<li>Test 1 &#34;Test 1&#34; has never run. <span class="action">Run the test, or plan it into a test suite.</span></li>',
    );
    expect(html.match(/<span class="gap-flag" title="[^"]+">Gap<\/span>/g)).toHaveLength(3);
    expect(renderChain(chain([]), noLinks)).toContain('<h2>1 gap</h2>');
    expect(renderChain(chain([]), noLinks)).toContain(
      'Story 1001 <span class="gap-flag" title="No tests cover story 1001">Gap</span>',
    );
  });

  it('shows unknown statuses and phases, dates SDP sends in another form, and the run cap', () => {
    const html = renderChain(
      chain(
        [test('1', { status: undefined, started: '14/12/2026' })],
        [defect('9', { phase: undefined, runId: 'r1' })],
        true,
      ),
      noLinks,
    );
    expect(html).toContain('<span class="status status-unknown">Unknown status</span>');
    expect(html).toContain('<span class="date">14/12/2026</span>');
    expect(html).toContain('<span class="status">Unknown phase</span>');
    expect(html).toContain('role="status">Some latest runs may be missing');
  });

  it('escapes names from SDP', () => {
    const html = renderChain(
      chain([{ ...test('1'), name: '<img src=x onerror=alert(1)>' }]),
      noLinks,
    );
    expect(html).not.toContain('<img');
    expect(html).toContain('&#60;img src=x onerror=alert(1)&#62;');
  });

  it('links every item to its SDP page, opening in a new tab', () => {
    // Short IDs: the secret scan flags SDP addresses with real-looking space and workspace IDs.
    const link = entityLinks(createMockSdp({ sharedSpace: '1', workspace: '2' }).context);
    expect(link('test', '11')).toBe(
      'https://sdp.example.com/ui/entity-navigation?p=1%2F2&entityType=test&id=11',
    );
    const html = renderChain(chain([test('1', {})], [defect('9', { runId: 'r1' })]), link);
    for (const [type, id] of [
      ['work_item', '1001'],
      ['test', '1'],
      ['run', 'r1'],
      ['work_item', '9'],
    ]) {
      expect(html).toContain(
        `<a href="https://sdp.example.com/ui/entity-navigation?p=1%2F2&#38;entityType=${type}&#38;id=${id}" target="_blank" rel="noopener noreferrer">`,
      );
    }
  });

  it('shows plain text when the URL tokens are missing', () => {
    const link = entityLinks(parseContext('https://x.example/page'));
    expect(link('test', '1')).toBeUndefined();
    expect(renderChain(chain([test('1')]), link)).not.toContain('<a ');
  });

  it('shortens ISO date-times only', () => {
    expect(shortDate('2026-12-14T19:34:33Z')).toBe('2026-12-14');
    expect(shortDate('yesterday')).toBe('yesterday');
  });
});
