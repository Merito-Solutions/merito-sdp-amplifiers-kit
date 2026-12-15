import { readFileSync } from 'node:fs';
import { validateGridTab } from '@merito-sdp-amplifiers/sdk';
import { beforeEach, describe, expect, it } from 'vitest';

const config = JSON.parse(
  readFileSync(new URL('../action-configuration.json', import.meta.url), 'utf8'),
);

describe('Feature Defects grid tab', () => {
  beforeEach(async ({ annotate }) => {
    await annotate('us#19013', 'work_item');
  });

  it('follows the documented grid tab rules', () => {
    expect(validateGridTab(config)).toEqual([]);
  });

  it('is named for the kit and opens a grid', () => {
    expect(config.name).toBe('merito-grid-tab-feature-defects');
    expect(config.mode).toMatchObject({ name: 'entity_list', display: 'grid' });
  });
});
