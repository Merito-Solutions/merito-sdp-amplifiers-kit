import { createBridge, SdpRestError } from '@merito-sdp-amplifiers/sdk';
import { createMockSdp } from '@merito-sdp-amplifiers/sdk/testing';
import { beforeEach, describe, expect, it } from 'vitest';
import { describeError, render, startApp } from './app.ts';
import type { ReadinessStory } from './story.ts';

const story = (id: string, name = `Story ${id}`): ReadinessStory => ({
  id,
  name,
  description: '',
  storyPoints: 3,
  phase: 'New',
  testCount: 2,
});

/** A load whose promises the test settles by hand. */
function manualLoad() {
  const pending = new Map<
    string,
    { resolve: (s: ReadinessStory) => void; reject: (e: unknown) => void }
  >();
  const load = (id: string) =>
    new Promise<ReadinessStory>((resolve, reject) => {
      pending.set(id, { resolve, reject });
    });
  return { load, pending };
}

function setup(entityIds: string[]) {
  const sdp = createMockSdp({ entityIds, entityType: 'story' });
  const root = { innerHTML: '' };
  const { load, pending } = manualLoad();
  const app = startApp({ root, window: sdp.window, bridge: createBridge(sdp.context, sdp), load });
  return { sdp, root, pending, app, stop: app.stop };
}

const settle = () => new Promise((resolve) => setTimeout(resolve, 0));

describe('Story Readiness', () => {
  beforeEach(async ({ annotate }) => {
    await annotate('us#20013', 'work_item');
  });

  it('asks for a single story when none or several are selected', () => {
    expect(setup([]).root.innerHTML).toContain('Select one story');
    expect(setup(['1', '2']).root.innerHTML).toContain('Select one story');
  });

  it('shows loading, then the story', async () => {
    const { root, pending, stop } = setup(['1001']);
    expect(root.innerHTML).toContain('aria-busy="true">Loading story 1001');
    pending.get('1001')?.resolve(story('1001', 'Login works'));
    await settle();
    expect(root.innerHTML).toContain('<h2>Login works</h2>');
    expect(root.innerHTML).toContain('<span class="detail">3 points</span>');
    expect(root.innerHTML).toContain('<span class="detail">2 tests</span>');
    stop();
  });

  it('shows a readable error when the load fails', async () => {
    const { root, pending } = setup(['1001']);
    pending
      .get('1001')
      ?.reject(new SdpRestError('GET', 'stories/1001', 403, 'platform.forbidden', 'x'));
    await settle();
    expect(root.innerHTML).toContain(
      `role="alert">Couldn't load story 1001: SDP answered HTTP 403 (platform.forbidden)`,
    );
  });

  it('describes other errors', () => {
    expect(describeError(new SdpRestError('GET', 'x', 500, undefined, 'x'))).toBe(
      'SDP answered HTTP 500',
    );
    expect(describeError(new Error('offline'))).toBe('offline');
    expect(describeError('odd')).toBe('odd');
  });

  it('follows selection changes and ignores loads that finish late', async () => {
    const { sdp, root, pending, stop } = setup(['1']);
    sdp.select(['2']);
    pending.get('2')?.resolve(story('2'));
    await settle();
    pending.get('1')?.resolve(story('1'));
    pending.get('1')?.reject(new Error('late'));
    await settle();
    expect(root.innerHTML).toContain('<h2>Story 2</h2>');

    sdp.select([]);
    expect(root.innerHTML).toContain('Select one story');
    stop();
  });

  it('ignores loads that finish after it stops', async () => {
    const { root, pending, stop } = setup(['1']);
    stop();
    pending.get('1')?.reject(new Error('late'));
    await settle();
    expect(root.innerHTML).toContain('Loading story 1');
  });

  it('shows unknown phases and missing estimates, and escapes story text', () => {
    const html = render({
      kind: 'loaded',
      story: { ...story('1', '<b>x</b>'), phase: undefined, storyPoints: undefined },
    });
    expect(html).toContain('<h2>&#60;b&#62;x&#60;/b&#62;</h2>');
    expect(html).toContain('Phase: Unknown');
    expect(html).toContain('<span class="detail">Not estimated</span>');
    expect(render({ kind: 'error', id: '1', message: '<i>' })).toContain('&#60;i&#62;');
  });

  it('reports start-up errors to SDP', () => {
    const sdp = createMockSdp();
    const window = { ...sdp.window, location: { href: 'not a url' } };
    expect(() =>
      startApp({
        root: { innerHTML: '' },
        window,
        bridge: createBridge(sdp.context, sdp),
        load: manualLoad().load,
      }),
    ).toThrow();
    expect(sdp.messagesNamed('octane_report_error')).toHaveLength(1);
  });
});

const readyStory: ReadinessStory = {
  ...story('1001', 'Ready story'),
  description:
    '<p>As a planner I want every story checked before planning so that the team never commits to work it does not yet understand well enough</p><p><strong>Acceptance criteria</strong></p><ul><li>It works</li></ul>',
};

describe('Story Readiness checklist', () => {
  beforeEach(async ({ annotate }) => {
    await annotate('us#20014', 'work_item');
  });

  it('shows Ready with every rule passed and no fixes', () => {
    const html = render({ kind: 'loaded', story: readyStory });
    expect(html).toContain(
      '<p class="verdict ready"><strong>Ready</strong>: 4 of 4 rules passed</p>',
    );
    expect(html.match(/<li class="pass"><span class="status">Pass<\/span>/g)).toHaveLength(4);
    expect(html).not.toContain('class="fix"');
    expect(html).toContain('<ul class="rules">');
    expect(html).toContain('Phase: New');
  });

  it('shows Not ready, each failed rule in text and its suggested fix', () => {
    const html = render({
      kind: 'loaded',
      story: { ...readyStory, storyPoints: undefined, testCount: 0 },
    });
    expect(html).toContain('<strong>Not ready</strong>: 2 of 4 rules passed');
    expect(html).toContain(
      '<li class="fail"><span class="status">Fail</span> <strong>Estimate</strong> <span class="detail">Not estimated</span><p class="fix">Estimate the story in story points with the team.</p></li>',
    );
    expect(html).toContain('<strong>Test coverage</strong> <span class="detail">0 tests</span>');
  });

  it('escapes the suggested fixes', () => {
    const html = render({ kind: 'loaded', story: { ...readyStory, description: '' } });
    expect(html).toContain('As a &#60;role&#62;, I want &#60;goal&#62;');
  });

  it('reloads and re-checks the story on Refresh', async () => {
    const { root, pending, app } = setup(['1001']);
    pending.get('1001')?.resolve({ ...readyStory, testCount: 0 });
    await settle();
    expect(root.innerHTML).toContain('Not ready');
    expect(root.innerHTML).toContain('data-action="refresh"');

    app.refresh();
    expect(root.innerHTML).toContain('Loading story 1001');
    pending.get('1001')?.resolve(readyStory);
    await settle();
    expect(root.innerHTML).toContain('<strong>Ready</strong>');
    app.stop();
  });

  it('offers Refresh after an error, and not when nothing is selected', () => {
    expect(render({ kind: 'error', id: '1', message: 'x' })).toContain('data-action="refresh"');
    expect(render({ kind: 'select' })).not.toContain('data-action="refresh"');
  });

  it('refreshes to the select prompt when nothing is selected', () => {
    const { root, app } = setup([]);
    app.refresh();
    expect(root.innerHTML).toContain('Select one story');
  });
});
