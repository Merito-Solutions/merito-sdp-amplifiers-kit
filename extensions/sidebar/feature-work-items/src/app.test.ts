import { createBridge, SdpRestError } from '@merito-sdp-amplifiers/sdk';
import { createMockSdp } from '@merito-sdp-amplifiers/sdk/testing';
import { beforeEach, describe, expect, it } from 'vitest';
import { describeError, render, startApp } from './app.ts';
import { renderWorkItems, summarize } from './view.ts';
import type { FeatureWorkItems, WorkItem } from './work-items.ts';

const item = (id: string, subtype: string, extra: Partial<WorkItem> = {}): WorkItem => ({
  id,
  name: `Item <${id}>`,
  subtype,
  phase: 'New',
  storyPoints: undefined,
  ...extra,
});
const data: FeatureWorkItems = {
  features: [
    {
      id: '10',
      name: 'Checkout',
      items: [
        item('101', 'story', { storyPoints: 5 }),
        item('102', 'defect', { phase: undefined }),
      ],
    },
    { id: '20', name: 'Empty', items: [] },
  ],
  truncated: false,
};

function manualLoad() {
  const pending: {
    ids: readonly string[];
    resolve: (d: FeatureWorkItems) => void;
    reject: (e: unknown) => void;
  }[] = [];
  const load = (ids: readonly string[]) =>
    new Promise<FeatureWorkItems>((resolve, reject) => pending.push({ ids, resolve, reject }));
  return { load, pending };
}

function setup(entityIds: string[]) {
  const sdp = createMockSdp({ entityIds, entityType: 'feature' });
  const root = { innerHTML: '' };
  const { load, pending } = manualLoad();
  const app = startApp({ root, window: sdp.window, bridge: createBridge(sdp.context, sdp), load });
  return { sdp, root, pending, app };
}
const settle = () => new Promise((resolve) => setTimeout(resolve, 0));

describe('Feature Work Items', () => {
  beforeEach(async ({ annotate }) => {
    await annotate('us#19008', 'work_item');
  });

  it('asks for a feature when nothing is selected', () => {
    expect(setup([]).root.innerHTML).toContain('Select one or more features');
  });

  it('loads every selected feature, then lists their work items grouped by feature', async () => {
    const { root, pending, app } = setup(['10', '20']);
    expect(root.innerHTML).toContain('aria-busy="true">Loading 2 features');
    expect(pending[0]?.ids).toEqual(['10', '20']);
    pending[0]?.resolve(data);
    await settle();
    expect(root.innerHTML).toContain('<strong>2</strong> 1 story · 1 defect');
    expect(root.innerHTML).toContain(
      'data-open="101">101</button><span class="name">Item &#60;101&#62;</span>',
    );
    expect(root.innerHTML).toContain('<span class="points">5 pts</span>');
    expect(root.innerHTML).toContain('No work items yet.');
    expect(root.innerHTML).toContain('data-action="refresh"');
    app.stop();
  });

  it('says loading 1 feature for a single selection', () => {
    expect(setup(['10']).root.innerHTML).toContain('Loading 1 feature…');
  });

  it('follows the selection and ignores a load that a newer one replaced', async () => {
    const { sdp, root, pending } = setup(['10']);
    sdp.select(['20']);
    pending[0]?.resolve(data);
    await settle();
    expect(root.innerHTML).toContain('aria-busy');
    pending[1]?.reject(new SdpRestError('GET', 'work_items', 403, 'platform.not_authorized', 'x'));
    await settle();
    expect(root.innerHTML).toContain(
      'role="alert">Couldn\'t load the work items: SDP answered HTTP 403 (platform.not_authorized)',
    );
  });

  it('reloads on Refresh and opens items as work items in SDP', async () => {
    const { sdp, pending, app } = setup(['10']);
    app.refresh();
    expect(pending).toHaveLength(2);
    app.open('101');
    expect(sdp.messagesNamed('octane_display_entity')[0]?.data).toMatchObject({
      entity_type: 'work_item',
      entity_id: '101',
    });
    app.stop();
    pending[1]?.resolve(data);
    await settle();
  });

  it('reports a start failure to SDP', () => {
    const sdp = createMockSdp({ entityIds: ['10'] });
    const bridge = createBridge(sdp.context, sdp);
    const window = {
      ...sdp.window,
      location: {
        get href(): string {
          throw new Error('boom');
        },
      },
    };
    expect(() =>
      startApp({ root: { innerHTML: '' }, window, bridge, load: async () => data }),
    ).toThrow('boom');
    expect(sdp.messagesNamed('octane_report_error')[0]?.data).toMatchObject({
      message: expect.stringContaining('failed to start'),
    });
  });

  it('summarizes counts and flags truncated lists', () => {
    expect(summarize([])).toBe('No work items');
    expect(
      summarize([
        item('1', 'story'),
        item('2', 'story'),
        item('3', 'quality_story'),
        item('4', 'quality_story'),
      ]),
    ).toBe('2 stories · 2 quality stories');
    expect(summarize([item('1', 'defect'), item('2', 'defect'), item('3', 'quality_story')])).toBe(
      '2 defects · 1 quality story',
    );
    expect(renderWorkItems({ ...data, truncated: true })).toContain(
      'role="status">Only the first work items',
    );
    expect(
      renderWorkItems({
        features: [{ id: '1', name: 'F', items: [item('9', 'epic')] }],
        truncated: false,
      }),
    ).toContain('title="epic">?</span>');
  });

  it('describes errors readably', () => {
    expect(describeError(new SdpRestError('GET', 'x', 500, undefined, 'x'))).toBe(
      'SDP answered HTTP 500',
    );
    expect(describeError(new Error('offline'))).toBe('offline');
    expect(describeError('odd')).toBe('odd');
    expect(render({ kind: 'select' })).toContain('<h1>Feature Work Items</h1>');
  });
});
