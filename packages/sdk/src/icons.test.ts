import { beforeEach, describe, expect, it } from 'vitest';
import { isSdpIcon, SDP_ICONS } from './icons.ts';

describe('SDP icons', () => {
  beforeEach(async ({ annotate }) => {
    await annotate('us#20020', 'work_item');
  });

  it("accepts names from SDP's icon set", () => {
    expect(isSdpIcon('details')).toBe(true);
    expect(isSdpIcon('validate-all')).toBe(true);
    expect(isSdpIcon('topology')).toBe(true);
  });

  it('rejects unknown names and non-strings', () => {
    expect(isSdpIcon('checklist')).toBe(false);
    expect(isSdpIcon('')).toBe(false);
    expect(isSdpIcon(undefined)).toBe(false);
    expect(isSdpIcon(42)).toBe(false);
  });

  it('lists each name once', () => {
    expect(new Set(SDP_ICONS).size).toBe(SDP_ICONS.length);
  });
});
