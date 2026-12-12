import { beforeEach, describe, expect, it } from 'vitest';
import { EXTENSION_KIND_LABELS, EXTENSION_KINDS, isExtensionKind } from './extension-kinds.ts';

describe('extension kinds', () => {
  beforeEach(async ({ annotate }) => {
    await annotate('us#21009', 'work_item');
  });

  it('covers all five SDP external action types', () => {
    expect(EXTENSION_KINDS).toEqual([
      'sidebar',
      'toolbar-button',
      'grid-tab',
      'aviator-chip',
      'scripted-widget',
    ]);
  });

  it('gives every kind a display name', () => {
    for (const kind of EXTENSION_KINDS) {
      expect(EXTENSION_KIND_LABELS[kind]).toBeTruthy();
    }
  });

  it('recognizes known kinds and rejects others', () => {
    expect(isExtensionKind('grid-tab')).toBe(true);
    expect(isExtensionKind('Grid Tab')).toBe(false);
    expect(isExtensionKind('widget')).toBe(false);
  });
});
