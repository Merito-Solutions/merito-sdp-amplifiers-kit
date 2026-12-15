import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { isSdpIcon } from '@merito-sdp-amplifiers/sdk';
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

describe('icon names', () => {
  beforeEach(async ({ annotate }) => {
    await annotate('us#20020', 'work_item');
  });

  it.each(NEEDS_ICON)("uses only icons from SDP's icon set for every %s action", (kind) => {
    for (const file of configsOf(kind)) {
      const { icon } = JSON.parse(readFileSync(file, 'utf8'));
      expect(isSdpIcon(icon), `${file}: "${icon}" is not in SDP's icon set`).toBe(true);
    }
  });

  it('gives each sidebar plugin its own icon', () => {
    const icons = configsOf('sidebar')
      .slice(1)
      .map((file) => JSON.parse(readFileSync(file, 'utf8')).icon);
    expect(new Set(icons).size).toBe(icons.length);
  });
});
