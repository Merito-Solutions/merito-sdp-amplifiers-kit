import { execFileSync } from 'node:child_process';
import { cpSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import { checkAll } from '../../.github/scripts/check-plugins.mjs';

const root = join(import.meta.dirname, '..', '..');
const script = join(root, '.github', 'scripts', 'check-plugins.mjs');
const scratch = mkdtempSync(join(tmpdir(), 'check-plugins-'));

/** Runs the check on one file and returns its exit code and output. */
function checkOne(kind: string, name: string, file: string): { code: number; out: string } {
  try {
    return { code: 0, out: execFileSync('node', [script, kind, name, file], { encoding: 'utf8' }) };
  } catch (error) {
    const e = error as { status: number; stdout: string };
    return { code: e.status, out: e.stdout };
  }
}

describe('plugin configurations', () => {
  beforeEach(async ({ annotate }) => {
    await annotate('us#23004', 'work_item');
  });
  afterAll(() => rmSync(scratch, { recursive: true, force: true }));

  it('checks every plugin and template, and every one that is not parked passes', () => {
    const results = checkAll();
    expect(results.length).toBeGreaterThanOrEqual(10);
    const failing = results.filter((r) => !r.parked && r.problems.length > 0);
    expect(failing, JSON.stringify(failing, null, 2)).toEqual([]);
  });

  it('still flags the parked scripted widget for the problem that broke the editor (defect#22014)', () => {
    const widget = checkAll().filter((r) => r.kind === 'scripted-widget');
    expect(widget.map((r) => r.parked)).toEqual([true, true]);
    for (const { problems } of widget) {
      expect(problems.join('\n')).toContain('entity_type must be an array');
      expect(problems.join('\n')).toContain('views must be an array');
    }
  });

  it.each([
    ['sidebar', 'context-inspector', { icon: undefined }, 'icon is required'],
    ['toolbar-button', 'selection-inspector', { dialog: 'huge' }, 'dialog must be one of'],
    ['grid-tab', 'feature-defects', { entity_type: undefined }, 'entity_type must be an array'],
    ['aviator-chip', 'review-acceptance-criteria', { views: 'details' }, 'views must be an array'],
  ])('refuses a broken %s configuration with a clear message', (kind, name, change, message) => {
    const source = join(root, 'extensions', kind, name, 'action-configuration.json');
    const file = join(scratch, `${kind}.json`);
    writeFileSync(file, JSON.stringify({ ...JSON.parse(readFileSync(source, 'utf8')), ...change }));
    const { code, out } = checkOne(kind, name, file);
    expect(code).toBe(1);
    expect(out).toContain('FAIL');
    expect(out).toContain(message);
    expect(checkOne(kind, name, source).code).toBe(0);
  });

  it('refuses a configuration that is not valid JSON', () => {
    const file = join(scratch, 'broken.json');
    writeFileSync(file, '{ "name": ');
    expect(checkOne('sidebar', 'x', file).out).toContain('not valid JSON');
  });

  it('fails the whole check when a plugin that is not parked breaks the rules', () => {
    const copy = join(scratch, 'repo');
    for (const dir of ['extensions/sidebar/wsjf', 'templates/sidebar']) {
      cpSync(
        join(root, dir, 'action-configuration.json'),
        join(copy, dir, 'action-configuration.json'),
      );
    }
    writeFileSync(
      join(copy, 'extensions/sidebar/wsjf/action-configuration.json'),
      JSON.stringify({ name: 'merito-sidebar-wsjf', title: 'WSJF', mode: { name: 'side_panel' } }),
    );
    const broken = checkAll(copy).find((r) => r.file.includes('wsjf'));
    expect(broken?.parked).toBe(false);
    expect(broken?.problems.length).toBeGreaterThan(0);
  });

  it('runs before bundling and on each built configuration, and in CI', () => {
    const bundle = readFileSync(join(root, '.github', 'scripts', 'bundle-extensions.sh'), 'utf8');
    expect(bundle).toContain('node .github/scripts/check-plugins.mjs\n');
    expect(bundle).toContain(
      'node .github/scripts/check-plugins.mjs "$kind" "$name" "$dir/dist/action-configuration.json"',
    );
    expect(bundle.indexOf('check-plugins.mjs "$kind"')).toBeLessThan(bundle.indexOf('zip -q'));
    const ci = readFileSync(join(root, '.github', 'workflows', 'ci.yml'), 'utf8');
    expect(ci).toContain('run: pnpm check:plugins');
  });
});
