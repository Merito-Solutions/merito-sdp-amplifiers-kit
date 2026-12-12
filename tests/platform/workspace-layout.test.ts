import { existsSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { EXTENSION_KINDS, isExtensionKind } from '@merito-sdp-amplifiers/sdk';
import { beforeEach, describe, expect, it } from 'vitest';

const extensionsDir = join(import.meta.dirname, '..', '..', 'extensions');
const kindFolders = readdirSync(extensionsDir, { withFileTypes: true })
  .filter((entry) => entry.isDirectory())
  .map((entry) => entry.name);

describe('workspace layout', () => {
  beforeEach(async ({ annotate }) => {
    await annotate('us#21009', 'work_item');
  });

  it('has a folder for every extension kind', () => {
    expect([...kindFolders].sort()).toEqual([...EXTENSION_KINDS].sort());
  });

  it('only has extension folders for known kinds', () => {
    expect(kindFolders.filter((name) => !isExtensionKind(name))).toEqual([]);
  });

  it('documents every extension kind with a README', () => {
    for (const kind of EXTENSION_KINDS) {
      expect(existsSync(join(extensionsDir, kind, 'README.md')), kind).toBe(true);
    }
  });
});
