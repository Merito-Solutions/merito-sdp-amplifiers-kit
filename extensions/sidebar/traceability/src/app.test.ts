import { createBridge, SdpRestError, WrongSubtypeError } from '@merito-sdp-amplifiers/sdk';
import { createMockSdp } from '@merito-sdp-amplifiers/sdk/testing';
import { beforeEach, describe, expect, it } from 'vitest';
import { describeError, render, startApp } from './app.ts';
import type { Chain } from './chain.ts';

const chain = (storyId: string, overrides: Partial<Chain> = {}): Chain => ({
  storyId,
  tests: [
    {
      id: '11',
      name: 'a',
      subtype: undefined,
      latestRun: { id: '1', status: 'Passed', started: undefined },
    },
    { id: '12', name: 'b', subtype: undefined, latestRun: undefined },
  ],
  defects: [],
  runsTruncated: false,
  ...overrides,
});

function manualLoad() {
  const pending = new Map<string, { resolve: (c: Chain) => void; reject: (e: unknown) => void }>();
  const load = (id: string) =>
    new Promise<Chain>((resolve, reject) => {
      pending.set(id, { resolve, reject });
    });
  return { load, pending };
}

function setup(entityIds: string[]) {
  const sdp = createMockSdp({ entityIds, entityType: 'story' });
  const root = { innerHTML: '' };
  const { load, pending } = manualLoad();
  const app = startApp({ root, window: sdp.window, bridge: createBridge(sdp.context, sdp), load });
  return { sdp, root, pending, app };
}

const settle = () => new Promise((resolve) => setTimeout(resolve, 0));

describe('Traceability', () => {
  beforeEach(async ({ annotate }) => {
    await annotate('us#19014', 'work_item');
  });

  it('asks for a single story when none or several are selected', () => {
    expect(setup([]).root.innerHTML).toContain('Select one story');
    expect(setup(['1', '2']).root.innerHTML).toContain('Select one story');
  });

  it('shows loading, then the chain with links into SDP', async () => {
    const { root, pending, app } = setup(['1001']);
    expect(root.innerHTML).toContain('aria-busy="true">Loading story 1001');
    pending.get('1001')?.resolve(chain('1001'));
    await settle();
    expect(root.innerHTML).toContain('href="https://sdp.example.com/ui/entity-navigation?p=');
    expect(root.innerHTML).toContain('&#38;entityType=test&#38;id=11"');
    expect(root.innerHTML).toContain('1 gap');
    expect(root.innerHTML).toContain('data-action="refresh"');
    expect(root.innerHTML).not.toContain('role="status"');
    app.stop();
  });

  it('says when some latest runs may be missing', () => {
    const html = render({ kind: 'loaded', chain: chain('1', { runsTruncated: true }) });
    expect(html).toContain('role="status">Some latest runs may be missing');
  });

  it('shows a readable error and offers Refresh', async () => {
    const { root, pending, app } = setup(['1001']);
    pending
      .get('1001')
      ?.reject(new SdpRestError('GET', 'tests', 401, 'platform.unauthorized', 'x'));
    await settle();
    expect(root.innerHTML).toContain(
      'role="alert">Couldn\'t load story 1001: SDP answered HTTP 401 (platform.unauthorized)',
    );
    expect(root.innerHTML).toContain('data-action="refresh"');
    app.refresh();
    expect(root.innerHTML).toContain('Loading story 1001');
  });

  it('describes other errors and escapes them', () => {
    expect(describeError(new SdpRestError('GET', 'x', 500, undefined, 'x'))).toBe(
      'SDP answered HTTP 500',
    );
    expect(describeError(new Error('offline'))).toBe('offline');
    expect(describeError('odd')).toBe('odd');
    expect(render({ kind: 'error', id: '1', message: '<i>' })).toContain('&#60;i&#62;');
  });

  it('follows selection changes and ignores loads that finish late or after it stops', async () => {
    const { sdp, root, pending, app } = setup(['1']);
    sdp.select(['2']);
    pending.get('2')?.resolve(chain('2'));
    await settle();
    pending.get('1')?.resolve(chain('1'));
    pending.get('1')?.reject(new Error('late'));
    await settle();
    expect(root.innerHTML).toContain('Story 2</a>');
    sdp.select([]);
    expect(root.innerHTML).toContain('Select one story');

    sdp.select(['3']);
    app.stop();
    pending.get('3')?.resolve(chain('3'));
    await settle();
    expect(root.innerHTML).toContain('Loading story 3');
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

describe('Traceability on other work items', () => {
  beforeEach(async ({ annotate }) => {
    await annotate('defect#19026', 'work_item');
  });

  it('says the panel is for user stories when the item is a defect, with no error', async () => {
    const { root, pending } = setup(['2002']);
    pending.get('2002')?.reject(new WrongSubtypeError('2002', 'defect', 'story'));
    await settle();
    expect(root.innerHTML).toContain('Traceability traces user stories. Item 2002 is a defect.');
    expect(root.innerHTML).not.toContain('role="alert"');
    expect(root.innerHTML).not.toContain('data-action="refresh"');
  });

  it('names quality stories and escapes the ID', () => {
    const html = render({ kind: 'not-story', id: '<3>', subtype: 'quality_story' });
    expect(html).toContain('Item &#60;3&#62; is a quality story.');
  });
});
