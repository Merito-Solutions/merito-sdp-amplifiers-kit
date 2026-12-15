import { execFileSync } from 'node:child_process';
import { mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import {
  parseWorkspaces,
  scopeConfiguration,
  workspaceSetting,
} from '../../.github/scripts/scope-workspaces.mjs';

const root = join(import.meta.dirname, '..', '..');
const script = join(root, '.github', 'scripts', 'scope-workspaces.mjs');
const scratch = mkdtempSync(join(tmpdir(), 'scope-workspaces-'));

/** Every committed action-configuration.json: templates and extensions. */
function committedConfigs(): string[] {
  const files: string[] = [];
  for (const base of ['templates', 'extensions']) {
    for (const entry of readdirSync(join(root, base), { recursive: true, encoding: 'utf8' })) {
      if (
        entry.endsWith('action-configuration.json') &&
        !entry.includes('node_modules') &&
        !entry.includes('dist')
      ) {
        files.push(join(root, base, entry));
      }
    }
  }
  return files;
}

describe('workspace scoping', () => {
  beforeEach(async ({ annotate }) => {
    await annotate('us#23011', 'work_item');
  });
  afterAll(() => rmSync(scratch, { recursive: true, force: true }));

  it('parses a comma-separated list of workspace IDs', () => {
    expect(parseWorkspaces('1001, 1002,1001')).toEqual([1001, 1002]);
    expect(parseWorkspaces('')).toEqual([]);
    expect(parseWorkspaces(undefined)).toEqual([]);
  });

  it('refuses values that are not workspace IDs', () => {
    expect(() => parseWorkspaces('1001,abc')).toThrow('"abc" is not a workspace ID');
    expect(() => parseWorkspaces('0')).toThrow('not a workspace ID');
  });

  it('reads the setting from the environment first, then .env', () => {
    const envFile = join(scratch, '.env');
    writeFileSync(envFile, 'SDP_URL=x\nMERITO_PLUGIN_WORKSPACES=2002\n');
    expect(workspaceSetting({ MERITO_PLUGIN_WORKSPACES: '3003' }, envFile)).toBe('3003');
    expect(workspaceSetting({}, envFile)).toBe('2002');
    expect(workspaceSetting({}, join(scratch, 'missing.env'))).toBeUndefined();
  });

  it('adds the allow-list, or leaves the configuration alone without one', () => {
    const config = { name: 'merito-sidebar-x', title: 'X' };
    expect(scopeConfiguration(config, [1001])).toEqual({ ...config, workspaces: [1001] });
    expect(scopeConfiguration(config, [])).toBe(config);
    expect(() => scopeConfiguration({ ...config, exclude_workspaces: [1] }, [1001])).toThrow(
      'exclude_workspaces',
    );
  });

  it('scopes a built configuration when run on a dist folder', () => {
    const dist = mkdtempSync(join(scratch, 'dist-'));
    writeFileSync(join(dist, 'action-configuration.json'), '{"name":"merito-sidebar-x"}');
    execFileSync('node', [script, dist], {
      cwd: scratch,
      env: { ...process.env, MERITO_PLUGIN_WORKSPACES: '1001' },
    });
    const built = JSON.parse(readFileSync(join(dist, 'action-configuration.json'), 'utf8'));
    expect(built.workspaces).toEqual([1001]);
  });

  it('keeps workspace IDs out of every committed configuration', () => {
    for (const file of committedConfigs()) {
      const config = JSON.parse(readFileSync(file, 'utf8'));
      expect(config.workspaces, file).toBeUndefined();
      expect(config.exclude_workspaces, file).toBeUndefined();
    }
  });
});
