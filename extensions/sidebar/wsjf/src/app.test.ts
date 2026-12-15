import { createBridge, SdpRestError } from '@merito-sdp-amplifiers/sdk';
import { createMockSdp } from '@merito-sdp-amplifiers/sdk/testing';
import { beforeEach, describe, expect, it } from 'vitest';
import { describeError, render, startApp } from './app.ts';
import type { WsjfFeature } from './wsjf.ts';

const feature = (extra: Partial<WsjfFeature> = {}): WsjfFeature => ({
  id: '10',
  name: 'Checkout <flow>',
  businessValue: 8,
  timeCriticality: 5,
  rroe: 3,
  jobSize: 4,
  sdpScore: undefined,
  ...extra,
});
const settle = () => new Promise((resolve) => setTimeout(resolve, 0));

function setup(
  entityIds: string[],
  options: {
    load?: (id: string) => Promise<WsjfFeature>;
    save?: (id: string, n: number) => Promise<void>;
  } = {},
) {
  const sdp = createMockSdp({ entityIds, entityType: 'feature' });
  const root = { innerHTML: '' };
  const loads: string[] = [];
  const saves: [string, number][] = [];
  const app = startApp({
    root,
    window: sdp.window,
    bridge: createBridge(sdp.context, sdp),
    load:
      options.load ??
      (async (id) => {
        loads.push(id);
        return feature({ id });
      }),
    save: options.save ?? (async (id, n) => void saves.push([id, n])),
  });
  return { sdp, root, app, loads, saves };
}

describe('WSJF panel', () => {
  beforeEach(async ({ annotate }) => {
    await annotate('us#19007', 'work_item');
  });

  it('asks for one feature', () => {
    expect(setup([]).root.innerHTML).toContain('Select a feature to see');
    expect(setup(['1', '2']).root.innerHTML).toContain('Select a single feature');
  });

  it('shows the score card, the cost of delay breakdown and the job size', async () => {
    const { root, app } = setup(['10']);
    expect(root.innerHTML).toContain('aria-busy="true">Loading feature 10');
    await settle();
    expect(root.innerHTML).toContain('<h2>Checkout &#60;flow&#62;</h2>');
    expect(root.innerHTML).toContain('<span class="value">4</span><span class="label">WSJF</span>');
    expect(root.innerHTML).toContain(
      '<dt class="total">Cost of delay</dt><dd class="total">16</dd>',
    );
    expect(root.innerHTML).toContain('value="4"');
    app.stop();
  });

  it("explains a missing score and shows SDP's stored score when it differs", () => {
    const empty = render({ kind: 'loaded', feature: feature({ jobSize: undefined, sdpScore: 2 }) });
    expect(empty).toContain('<span class="value">–</span>');
    expect(empty).toContain('Set the cost of delay fields and a job size');
    expect(empty).toContain("SDP's stored WSJF score: 2");
    expect(empty).toContain('value=""');
    expect(render({ kind: 'loaded', feature: feature({ sdpScore: 4 }) })).not.toContain(
      'stored WSJF',
    );
  });

  it('saves a valid job size, refreshes the feature in SDP and reloads', async () => {
    const { sdp, root, app, saves, loads } = setup(['10']);
    await settle();
    await app.saveJobSize('8');
    expect(saves).toEqual([['10', 8]]);
    expect(sdp.messagesNamed('octane_refresh_entity')[0]?.data).toMatchObject({
      entity_type: 'feature',
      entity_ids: ['10'],
    });
    expect(loads).toEqual(['10', '10']);
    expect(root.innerHTML).toContain('role="status">Job size saved as 8.');
  });

  it('rejects an invalid job size without saving', async () => {
    const { root, app, saves } = setup(['10']);
    await settle();
    await app.saveJobSize('abc');
    expect(saves).toHaveLength(0);
    expect(root.innerHTML).toContain('role="alert">Enter the job size as a whole number.');
  });

  it('shows why a save failed and keeps the feature', async () => {
    const { root, app, sdp } = setup(['10'], {
      save: async () => {
        throw new SdpRestError('PUT', 'features/10', 403, 'platform.not_authorized', 'x');
      },
    });
    await settle();
    const saving = app.saveJobSize('8');
    expect(root.innerHTML).toContain('Saving…');
    expect(root.innerHTML).toContain('disabled');
    await app.saveJobSize('9');
    await saving;
    expect(root.innerHTML).toContain('Not saved: SDP answered HTTP 403 (platform.not_authorized)');
    expect(sdp.messagesNamed('octane_refresh_entity')).toHaveLength(0);
  });

  it('ignores saving when no feature is loaded', async () => {
    const { app, saves } = setup([]);
    await app.saveJobSize('8');
    expect(saves).toHaveLength(0);
  });

  it('shows load errors, offers Refresh and follows the selection', async () => {
    let fail = true;
    const { sdp, root, app } = setup(['10'], {
      load: async (id) => {
        if (fail) throw new Error('offline');
        return feature({ id });
      },
    });
    await settle();
    expect(root.innerHTML).toContain('role="alert">Couldn\'t load feature 10: offline');
    expect(root.innerHTML).toContain('data-action="refresh"');
    fail = false;
    app.refresh();
    await settle();
    expect(root.innerHTML).toContain('WSJF</span>');
    sdp.select(['1', '2']);
    expect(root.innerHTML).toContain('Select a single feature');
    app.stop();
  });

  it('ignores a load that finishes after the selection changed', async () => {
    let resolveFirst!: (f: WsjfFeature) => void;
    const { sdp, root } = setup(['10'], {
      load: (id) =>
        id === '10'
          ? new Promise((r) => {
              resolveFirst = r;
            })
          : Promise.reject(new Error('second')),
    });
    sdp.select(['20']);
    await settle();
    resolveFirst(feature());
    await settle();
    expect(root.innerHTML).toContain("Couldn't load feature 20: second");
  });

  it('reports a start failure to SDP', () => {
    const sdp = createMockSdp({ entityIds: ['10'] });
    const window = {
      ...sdp.window,
      location: {
        get href(): string {
          throw new Error('boom');
        },
      },
    };
    expect(() =>
      startApp({
        root: { innerHTML: '' },
        window,
        bridge: createBridge(sdp.context, sdp),
        load: async () => feature(),
        save: async () => {},
      }),
    ).toThrow('boom');
    expect(sdp.messagesNamed('octane_report_error')).toHaveLength(1);
  });

  it('describes errors readably', () => {
    expect(describeError(new SdpRestError('GET', 'x', 500, undefined, 'x'))).toBe(
      'SDP answered HTTP 500',
    );
    expect(describeError('odd')).toBe('odd');
  });
});
