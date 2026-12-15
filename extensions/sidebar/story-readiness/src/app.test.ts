import { createBridge, SdpRestError, WrongSubtypeError } from '@merito-sdp-amplifiers/sdk';
import { createMockSdp } from '@merito-sdp-amplifiers/sdk/testing';
import { beforeEach, describe, expect, it } from 'vitest';
import { describeError, render, startApp } from './app.ts';
import { CRITERIA_TEMPLATE, type StoryChange } from './fixes.ts';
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

/** A save whose promises the test settles by hand. */
function manualSave() {
  const calls: { resolve: () => void; reject: (e: unknown) => void }[] = [];
  return {
    calls,
    next: () =>
      new Promise<void>((resolve, reject) => {
        calls.push({ resolve, reject });
      }),
  };
}

function setup(entityIds: string[]) {
  const sdp = createMockSdp({ entityIds, entityType: 'story' });
  const root = { innerHTML: '' };
  const { load, pending } = manualLoad();
  const saves: { id: string; change: StoryChange }[] = [];
  const saving = manualSave();
  const app = startApp({
    root,
    window: sdp.window,
    bridge: createBridge(sdp.context, sdp),
    load,
    save: (id, change) => {
      saves.push({ id, change });
      return saving.next();
    },
  });
  return { sdp, root, pending, app, stop: app.stop, saves, saving };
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
        save: manualSave().next,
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
      '<li class="fail"><span class="status">Fail</span> <strong>Estimate</strong> <span class="detail">Not estimated</span><div class="fix"><p>Estimate the story in story points with the team.</p>',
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

describe('Story Readiness fixes in the panel', () => {
  beforeEach(async ({ annotate }) => {
    await annotate('us#23002', 'work_item');
  });

  const notReady: ReadinessStory = {
    ...readyStory,
    description: '<p>Too short.</p>',
    storyPoints: undefined,
    testCount: 0,
  };

  async function loaded(value: ReadinessStory = notReady) {
    const env = setup(['1001']);
    env.pending.get('1001')?.resolve(value);
    await settle();
    return env;
  }

  it('offers fixes only for failed acceptance criteria and estimate rules', () => {
    const html = render({ kind: 'loaded', story: notReady });
    expect(html).toContain('data-action="add-criteria">Add acceptance criteria</button>');
    expect(html).toContain('<input id="story-points" type="number" min="1"');
    expect(html).toContain('data-action="save-estimate">Save estimate</button>');
    expect(html.match(/<div class="fix">/g)).toHaveLength(4);
    expect(html.match(/<button/g)).toHaveLength(3);
    expect(render({ kind: 'loaded', story: readyStory })).not.toContain('data-action="add-');
  });

  it('appends the criteria template, asks SDP to refresh the story and re-checks it', async () => {
    const { sdp, root, app, saves, saving, pending } = await loaded();
    const done = app.applyFix({ kind: 'criteria' });
    expect(root.innerHTML).toContain('aria-busy="true">Saving…');
    expect(root.innerHTML).toContain('data-action="add-criteria" disabled>');
    expect(saves).toEqual([
      { id: '1001', change: { description: `<p>Too short.</p>${CRITERIA_TEMPLATE}` } },
    ]);

    saving.calls[0]?.resolve();
    await done;
    expect(sdp.messagesNamed('octane_refresh_entity')[0]?.data).toEqual({
      entity_type: 'story',
      entity_ids: ['1001'],
    });
    expect(root.innerHTML).toContain('Loading story 1001');
    pending.get('1001')?.resolve(readyStory);
    await settle();
    expect(root.innerHTML).toContain('<strong>Ready</strong>');
    app.stop();
  });

  it('saves a valid estimate', async () => {
    const { app, saves, saving } = await loaded();
    const done = app.applyFix({ kind: 'estimate', points: ' 5 ' });
    saving.calls[0]?.resolve();
    await done;
    expect(saves).toEqual([{ id: '1001', change: { story_points: 5 } }]);
  });

  it('refuses an invalid estimate without calling SDP', async () => {
    const { root, app, saves } = await loaded();
    await app.applyFix({ kind: 'estimate', points: '2.5' });
    expect(saves).toHaveLength(0);
    expect(root.innerHTML).toContain(
      'role="alert">Couldn\'t save the fix: Enter a whole number of story points from 1 to 999',
    );
  });

  it('shows a failed save and leaves the story unchanged', async () => {
    const { sdp, root, app, saving } = await loaded();
    const done = app.applyFix({ kind: 'criteria' });
    saving.calls[0]?.reject(new SdpRestError('PUT', 'stories/1001', 403, undefined, 'x'));
    await done;
    expect(root.innerHTML).toContain("Couldn't save the fix: SDP answered HTTP 403");
    expect(root.innerHTML).toContain('<strong>Not ready</strong>');
    expect(root.innerHTML).not.toContain('disabled');
    expect(sdp.messagesNamed('octane_refresh_entity')).toHaveLength(0);
  });

  it('ignores clicks while saving and when no story is loaded', async () => {
    const { app, saves } = await loaded();
    void app.applyFix({ kind: 'criteria' });
    await app.applyFix({ kind: 'criteria' });
    expect(saves).toHaveLength(1);

    const empty = setup([]);
    await empty.app.applyFix({ kind: 'criteria' });
    expect(empty.saves).toHaveLength(0);
  });

  it('ignores a save that finishes after the selection changed', async () => {
    const { sdp, root, app, saving } = await loaded();
    const done = app.applyFix({ kind: 'criteria' });
    sdp.select(['2002']);
    saving.calls[0]?.reject(new Error('late'));
    await done;
    expect(root.innerHTML).toContain('Loading story 2002');

    const second = await loaded();
    const finished = second.app.applyFix({ kind: 'criteria' });
    second.sdp.select([]);
    second.saving.calls[0]?.resolve();
    await finished;
    expect(second.root.innerHTML).toContain('Select one story');
    expect(second.sdp.messagesNamed('octane_refresh_entity')).toHaveLength(1);
  });

  it('refreshes the story when SDP passes no entity type', async () => {
    const sdp = createMockSdp({ entityIds: ['1001'], entityType: '' });
    const { load, pending } = manualLoad();
    const saving = manualSave();
    const app = startApp({
      root: { innerHTML: '' },
      window: sdp.window,
      bridge: createBridge(sdp.context, sdp),
      load,
      save: saving.next,
    });
    pending.get('1001')?.resolve(notReady);
    await settle();
    const done = app.applyFix({ kind: 'criteria' });
    saving.calls[0]?.resolve();
    await done;
    expect(sdp.messagesNamed('octane_refresh_entity')[0]?.data).toMatchObject({
      entity_type: 'story',
    });
  });
});

describe('Story Readiness on other work items', () => {
  beforeEach(async ({ annotate }) => {
    await annotate('defect#19026', 'work_item');
  });

  it('says the panel is for user stories when the item is a defect, with no error', async () => {
    const { root, pending } = setup(['2002']);
    pending.get('2002')?.reject(new WrongSubtypeError('2002', 'defect', 'story'));
    await settle();
    expect(root.innerHTML).toContain('Story Readiness checks user stories. Item 2002 is a defect.');
    expect(root.innerHTML).not.toContain('role="alert"');
    expect(root.innerHTML).not.toContain('data-action="refresh"');
  });

  it('names quality stories and escapes the ID', () => {
    const html = render({ kind: 'not-story', id: '<3>', subtype: 'quality_story' });
    expect(html).toContain('Item &#60;3&#62; is a quality story.');
  });
});
