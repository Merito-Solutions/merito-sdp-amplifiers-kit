import { spawnSync } from 'node:child_process';
import { mkdtempSync, readdirSync, readFileSync, rmSync, statSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, relative } from 'node:path';
import { EXTENSION_KINDS } from '@merito-sdp-amplifiers/sdk';
import { afterAll, beforeEach, describe, expect, it } from 'vitest';

const root = join(import.meta.dirname, '..', '..');
const script = join(root, 'scripts', 'create-plugin.mjs');
const scratch = mkdtempSync(join(tmpdir(), 'create-plugin-'));

const run = (...args: string[]) =>
  spawnSync(process.execPath, [script, ...args], { encoding: 'utf8', cwd: root });

/** Every file under dir, as relative path to contents, skipping installed and built output. */
function snapshot(dir: string): Record<string, string> {
  const files: Record<string, string> = {};
  const walk = (current: string) => {
    for (const entry of readdirSync(current)) {
      if (entry === 'node_modules' || entry === 'dist') continue;
      const path = join(current, entry);
      if (statSync(path).isDirectory()) walk(path);
      else files[relative(dir, path)] = readFileSync(path, 'utf8');
    }
  };
  walk(dir);
  return files;
}

describe('create-plugin', () => {
  beforeEach(async ({ annotate }) => {
    await annotate('us#21011', 'work_item');
  });
  afterAll(() => rmSync(scratch, { recursive: true, force: true }));

  it.each([
    ['sidebar', 'context-inspector', 'us#21011'],
    ['toolbar-button', 'selection-inspector', 'us#19012'],
    ['scripted-widget', 'filtered-list', 'us#20010'],
    ['grid-tab', 'feature-defects', 'us#19013'],
    ['aviator-chip', 'review-acceptance-criteria', 'us#20011'],
  ])('regenerates the committed %s example (%s) exactly', (kind, name, workItem) => {
    const out = join(scratch, kind, name);
    const result = run(name, '--kind', kind, '--work-item', workItem, '--out', out);
    expect(result.status, result.stderr).toBe(0);
    // Each committed plugin's merito metadata (status, feature, testing) is its own (us#19018).
    const withoutMetadata = (files: Record<string, string>) => {
      const pkg = JSON.parse(files['package.json'] ?? '{}');
      delete pkg.merito;
      return { ...files, 'package.json': JSON.stringify(pkg) };
    };
    expect(withoutMetadata(snapshot(out))).toEqual(
      withoutMetadata(snapshot(join(root, 'extensions', kind, name))),
    );
  });

  it('fills in the name, title and work item everywhere', () => {
    const out = join(scratch, 'story-readiness');
    const result = run('story-readiness', '--work-item', 'us#42', '--out', out);
    expect(result.status, result.stderr).toBe(0);
    const files = snapshot(out);
    expect(Object.values(files).join('\n')).not.toMatch(/__[A-Z_]+__/);
    expect(files['src/app.test.ts']).toContain("annotate('us#42', 'work_item')");

    const action = JSON.parse(files['action-configuration.json'] ?? '{}');
    expect(action).toMatchObject({
      name: 'merito-sidebar-story-readiness',
      title: 'Story Readiness',
      mode: { name: 'side_panel' },
    });
    expect(action.url).toMatch(/^\{bundle_url\}\/story-readiness\/index\.html\?shared_space=/);
    expect(action.url).toContain('#entity_ids={entity_ids}');
    expect(JSON.parse(files['package.json'] ?? '{}').name).toBe(
      '@merito-sdp-amplifiers/sidebar-story-readiness',
    );
  });

  it('generates a toolbar button with only documented configuration keys', async ({ annotate }) => {
    await annotate('us#19012', 'work_item');
    const out = join(scratch, 'bulk-close');
    const result = run(
      'bulk-close',
      '--kind',
      'toolbar-button',
      '--work-item',
      'us#7',
      '--out',
      out,
    );
    expect(result.status, result.stderr).toBe(0);
    const files = snapshot(out);
    expect(Object.values(files).join('\n')).not.toMatch(/__[A-Z_]+__/);
    const action = JSON.parse(files['action-configuration.json'] ?? '{}');
    expect(Object.keys(action).sort()).toEqual(
      [
        'dialog',
        'entity_type',
        'events',
        'icon',
        'name',
        'single_entity',
        'title',
        'url',
        'views',
      ].sort(),
    );
    expect(action).toMatchObject({
      name: 'merito-toolbar-button-bulk-close',
      title: 'Bulk Close',
      events: true,
    });
    expect(action.url).toContain('dialog_id={dialog_id}');
    expect(JSON.parse(files['package.json'] ?? '{}').name).toBe(
      '@merito-sdp-amplifiers/toolbar-button-bulk-close',
    );
  });

  it('gives every extension the scripts its README tells you to run', async ({ annotate }) => {
    await annotate('defect#20012', 'work_item');
    const extensions = join(root, 'extensions');
    const missing: string[] = [];
    for (const kind of readdirSync(extensions)) {
      if (!statSync(join(extensions, kind)).isDirectory()) continue;
      for (const name of readdirSync(join(extensions, kind))) {
        const dir = join(extensions, kind, name);
        if (!statSync(dir).isDirectory()) continue;
        const readme = readFileSync(join(dir, 'README.md'), 'utf8');
        const scripts = JSON.parse(readFileSync(join(dir, 'package.json'), 'utf8')).scripts ?? {};
        for (const [, script] of readme.matchAll(/pnpm --dir \S+ ([a-z:-]+)/g)) {
          if (!script || !(script in scripts)) missing.push(`${kind}/${name}: ${script}`);
        }
      }
    }
    expect(missing).toEqual([]);
  });

  it('has a template for every SDP extension kind', async ({ annotate }) => {
    await annotate('us#20011', 'work_item');
    expect(readdirSync(join(root, 'templates')).sort()).toEqual([...EXTENSION_KINDS].sort());
    const script = readFileSync(join(root, 'scripts', 'create-plugin.mjs'), 'utf8');
    expect(script).toContain(`const KINDS = [${EXTENSION_KINDS.map((k) => `'${k}'`).join(', ')}];`);
  });

  it('rejects invalid input without writing anything', () => {
    const cases: [string[], string][] = [
      [['Bad_Name', '--work-item', 'us#1'], 'lowercase with hyphens'],
      [['ok-name'], '--work-item us#123'],
      [['ok-name', '--work-item', 'story 1'], '--work-item us#123'],
      [['ok-name', '--work-item', 'us#1', '--kind', 'toolbar'], 'unknown kind "toolbar"'],
      [['ok-name', '--work-item', 'us#1', '--title', '<script>'], 'title cannot contain'],
      [['context-inspector', '--work-item', 'us#1'], 'already exists'],
    ];
    for (const [args, message] of cases) {
      const result = run(
        ...args,
        ...(args[0] === 'context-inspector' ? [] : ['--out', join(scratch, 'no')]),
      );
      expect(result.status, args.join(' ')).toBe(1);
      expect(result.stderr).toContain(message);
    }
    expect(readdirSync(scratch)).not.toContain('no');
  });
});
