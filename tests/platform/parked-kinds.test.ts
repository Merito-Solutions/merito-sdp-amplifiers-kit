import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { beforeEach, describe, expect, it } from 'vitest';

const root = join(import.meta.dirname, '..', '..');
const script = readFileSync(join(root, '.github', 'scripts', 'bundle-extensions.sh'), 'utf8');

describe('parked plugin kinds', () => {
  beforeEach(async ({ annotate }) => {
    await annotate('us#23005', 'work_item');
  });

  it('never bundles scripted widgets', () => {
    const parked = script.match(/^PARKED_KINDS="([^"]*)"$/m)?.[1]?.split(' ') ?? [];
    expect(parked).toContain('scripted-widget');
    expect(script).toContain('parked, not bundled');
  });

  it('tells readers not to upload a parked widget', () => {
    for (const readme of [
      join(root, 'extensions', 'scripted-widget', 'hello-world', 'README.md'),
      join(root, 'templates', 'scripted-widget', 'README.md'),
    ]) {
      expect(readFileSync(readme, 'utf8'), readme).toContain('## Parked: do not upload');
    }
  });
});
