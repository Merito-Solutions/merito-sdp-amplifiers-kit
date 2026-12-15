import { readFileSync } from 'node:fs';
import { bundleFile, validateAviatorChip } from '@merito-sdp-amplifiers/sdk';
import { beforeEach, describe, expect, it } from 'vitest';

const read = (path: string) => readFileSync(new URL(`../${path}`, import.meta.url), 'utf8');
const config = JSON.parse(read('action-configuration.json'));

describe('Review Acceptance Criteria Aviator chip', () => {
  beforeEach(async ({ annotate }) => {
    await annotate('us#20011', 'work_item');
  });

  it('follows the documented Aviator chip rules', () => {
    expect(validateAviatorChip(config)).toEqual([]);
  });

  it('bundles the prompt file its url names, and the prompt is not empty', () => {
    const file = bundleFile(config.url);
    expect(file).toBeDefined();
    expect(read(file ?? '').trim()).not.toBe('');
  });

  it('is named for the kit', () => {
    expect(config.name).toBe('merito-aviator-chip-review-acceptance-criteria');
  });
});
