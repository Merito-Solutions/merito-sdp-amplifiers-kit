import { restClientFromContext } from '@merito-sdp-amplifiers/sdk';
import { createMockSdp } from '@merito-sdp-amplifiers/sdk/testing';
import { beforeEach, describe, expect, it } from 'vitest';
import {
  costOfDelay,
  FIELDS,
  loadFeature,
  parseJobSize,
  saveJobSize,
  toNumber,
  type WsjfFeature,
  wsjf,
} from './wsjf.ts';

const feature = (extra: Partial<WsjfFeature> = {}): WsjfFeature => ({
  id: '10',
  name: 'F',
  businessValue: 8,
  timeCriticality: 5,
  rroe: 3,
  jobSize: 4,
  sdpScore: undefined,
  ...extra,
});
function setup() {
  const sdp = createMockSdp({ entityIds: ['10'], entityType: 'feature', xsrfToken: 'tok' });
  return { sdp, api: restClientFromContext(sdp.context, { fetch: sdp.fetch }) };
}

describe('WSJF', () => {
  beforeEach(async ({ annotate }) => {
    await annotate('us#19007', 'work_item');
  });

  it('reads numbers, numeric strings and list values', () => {
    expect(toNumber(5)).toBe(5);
    expect(toNumber('8')).toBe(8);
    expect(toNumber({ name: '13' })).toBe(13);
    expect(toNumber({ name: null })).toBeUndefined();
    expect(toNumber({})).toBeUndefined();
    expect(toNumber(null)).toBeUndefined();
    expect(toNumber(undefined)).toBeUndefined();
    expect(toNumber('')).toBeUndefined();
    expect(toNumber('High')).toBeUndefined();
  });

  it('computes cost of delay and WSJF', () => {
    expect(costOfDelay(feature())).toBe(16);
    expect(wsjf(feature())).toBe(4);
    expect(wsjf(feature({ jobSize: 3 }))).toBe(5.3);
    expect(costOfDelay(feature({ timeCriticality: undefined }))).toBe(11);
    expect(
      costOfDelay(
        feature({ businessValue: undefined, timeCriticality: undefined, rroe: undefined }),
      ),
    ).toBeUndefined();
    expect(
      wsjf(feature({ businessValue: undefined, timeCriticality: undefined, rroe: undefined })),
    ).toBeUndefined();
    expect(wsjf(feature({ jobSize: undefined }))).toBeUndefined();
    expect(wsjf(feature({ jobSize: 0 }))).toBeUndefined();
  });

  it('accepts whole job sizes from 1 to 100', () => {
    expect(parseJobSize(' 8 ')).toBe(8);
    expect(parseJobSize('100')).toBe(100);
    expect(parseJobSize('0')).toBe('Job size must be between 1 and 100.');
    expect(parseJobSize('101')).toBe('Job size must be between 1 and 100.');
    expect(parseJobSize('2.5')).toBe('Enter the job size as a whole number.');
    expect(parseJobSize('')).toBe('Enter the job size as a whole number.');
  });

  it('loads a feature with its WSJF fields', async () => {
    const { sdp, api } = setup();
    sdp.respond('GET', 'features/10', {
      id: 10,
      name: 'Checkout',
      business_value: 8,
      time_criticality: { name: '5' },
      rroe: null,
      job_size: 4,
      wsjf_score: 3.25,
    });
    expect(await loadFeature(api, '10')).toEqual({
      id: '10',
      name: 'Checkout',
      businessValue: 8,
      timeCriticality: 5,
      rroe: undefined,
      jobSize: 4,
      sdpScore: 3.25,
    });
    expect(new URLSearchParams(sdp.requests[0]?.path.split('?')[1]).get('fields')).toBe(
      FIELDS.join(','),
    );
    sdp.respond('GET', 'features/11', { id: 11 });
    expect((await loadFeature(api, '11')).name).toBe('Feature 11');
  });

  it('saves the job size with a PUT that carries the XSRF header', async () => {
    const { sdp, api } = setup();
    sdp.respond('PUT', 'features/10', { id: 10 });
    await saveJobSize(api, '10', 8);
    expect(sdp.requests[0]).toMatchObject({ method: 'PUT', body: { job_size: 8 } });
    expect(Object.keys(sdp.requests[0]?.headers ?? {}).map((h) => h.toLowerCase())).toContain(
      'xsrf-header',
    );
  });

  it('refuses IDs that are not numbers', async () => {
    const { sdp, api } = setup();
    await expect(loadFeature(api, 'x')).rejects.toThrow('"x" is not a feature ID');
    await expect(saveJobSize(api, 'x', 1)).rejects.toThrow('"x" is not a feature ID');
    expect(sdp.requests).toHaveLength(0);
  });
});
