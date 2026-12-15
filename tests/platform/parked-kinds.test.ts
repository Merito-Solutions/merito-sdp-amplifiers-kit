import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { beforeEach, describe, expect, it } from 'vitest';

const root = join(import.meta.dirname, '..', '..');
const script = readFileSync(join(root, '.github', 'scripts', 'bundle-extensions.sh'), 'utf8');

describe('parked plugins', () => {
  beforeEach(async ({ annotate }) => {
    await annotate('us#23005', 'work_item');
  });

  it('skips plugins whose package.json status is parked when bundling', () => {
    expect(script).toContain(".merito?.status === 'parked'");
    expect(script).toContain('parked, not bundled');
  });

  it('keeps the scripted widget parked', () => {
    const pkg = join(root, 'extensions', 'scripted-widget', 'filtered-list', 'package.json');
    expect(JSON.parse(readFileSync(pkg, 'utf8')).merito.status).toBe('parked');
  });

  it('tells readers not to upload a parked widget', () => {
    for (const readme of [
      join(root, 'extensions', 'scripted-widget', 'filtered-list', 'README.md'),
      join(root, 'templates', 'scripted-widget', 'README.md'),
    ]) {
      expect(readFileSync(readme, 'utf8'), readme).toContain('## Parked: do not upload');
    }
  });
});
