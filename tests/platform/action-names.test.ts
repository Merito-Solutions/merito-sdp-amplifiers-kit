import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { beforeEach, describe, expect, it } from 'vitest';

const root = join(import.meta.dirname, '..', '..');

interface Action {
  file: string;
  expected: string;
  name: unknown;
}

/** Every action-configuration.json under a folder laid out as <kind>/<name>/. */
function actionsIn(dir: string, nameOf: (kind: string, name: string) => string): Action[] {
  const actions: Action[] = [];
  for (const kind of readdirSync(dir, { withFileTypes: true })) {
    if (!kind.isDirectory()) continue;
    for (const ext of readdirSync(join(dir, kind.name), { withFileTypes: true })) {
      const file = join(dir, kind.name, ext.name, 'action-configuration.json');
      if (!ext.isDirectory() || !existsSync(file)) continue;
      const { name } = JSON.parse(readFileSync(file, 'utf8'));
      actions.push({ file, expected: nameOf(kind.name, ext.name), name });
    }
  }
  return actions;
}

const extensions = actionsIn(join(root, 'extensions'), (kind, name) => `merito-${kind}-${name}`);

describe('action names', () => {
  beforeEach(async ({ annotate }) => {
    await annotate('defect#22013', 'work_item');
  });

  it('finds the extensions to check', () => {
    expect(extensions.length).toBeGreaterThan(0);
  });

  it('names every extension merito-<kind>-<folder>', () => {
    for (const action of extensions) expect(action.name, action.file).toBe(action.expected);
  });

  it('gives every extension a unique name, as SDP requires across a shared space', () => {
    const names = extensions.map((action) => action.name);
    expect(names.filter((name, i) => names.indexOf(name) !== i)).toEqual([]);
  });

  it('generates names with the kind in every template', () => {
    const templates = join(root, 'templates');
    for (const kind of readdirSync(templates, { withFileTypes: true })) {
      const file = join(templates, kind.name, 'action-configuration.json');
      if (!kind.isDirectory() || !existsSync(file)) continue;
      expect(JSON.parse(readFileSync(file, 'utf8')).name, file).toBe(
        `merito-${kind.name}-__NAME__`,
      );
    }
  });
});
