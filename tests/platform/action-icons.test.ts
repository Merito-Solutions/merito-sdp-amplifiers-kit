import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { beforeEach, describe, expect, it } from 'vitest';

const root = join(import.meta.dirname, '..', '..');

/** Kinds that SDP refuses to upload without a top-level icon (defect#19016). */
const NEEDS_ICON = ['sidebar', 'toolbar-button', 'scripted-widget'];

/** The action-configuration.json files of a kind: its template and every extension. */
function configsOf(kind: string): string[] {
  const files = [join(root, 'templates', kind, 'action-configuration.json')];
  const dir = join(root, 'extensions', kind);
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    if (entry.isDirectory()) files.push(join(dir, entry.name, 'action-configuration.json'));
  }
  return files.filter((file) => existsSync(file));
}

describe('action icons', () => {
  beforeEach(async ({ annotate }) => {
    await annotate('defect#19016', 'work_item');
  });

  it.each(NEEDS_ICON)('gives every %s action an icon', (kind) => {
    const files = configsOf(kind);
    expect(files.length).toBeGreaterThan(1);
    for (const file of files) {
      const { icon } = JSON.parse(readFileSync(file, 'utf8'));
      expect(typeof icon === 'string' && icon.trim() !== '', file).toBe(true);
    }
  });
});
