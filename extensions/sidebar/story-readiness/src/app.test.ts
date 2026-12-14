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
  const stop = startApp({ root, window: sdp.window, bridge: createBridge(sdp.context, sdp), load });
  return { sdp, root, pending, stop };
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
    expect(root.innerHTML).toContain('<dt>Story points</dt><dd>3</dd>');
    expect(root.innerHTML).toContain('<dt>Tests</dt><dd>2</dd>');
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
    expect(html).toContain('<dt>Phase</dt><dd>Unknown</dd>');
    expect(html).toContain('<dt>Story points</dt><dd>None</dd>');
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
