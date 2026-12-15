import { execFileSync } from 'node:child_process';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { EXTENSION_KINDS } from '@merito-sdp-amplifiers/sdk';
import { beforeEach, describe, expect, it } from 'vitest';

const root = join(import.meta.dirname, '..', '..');
const STATUSES = ['active', 'example', 'experimental', 'parked'];
const TESTING_LEVELS = ['automated', 'tenant-verified'];
const WORK_ITEM = /^(us|qs|defect)#\d+$/;

interface Plugin {
  kind: string;
  name: string;
  dir: string;
  pkg: Record<string, any>;
}

function plugins(): Plugin[] {
  const found: Plugin[] = [];
  for (const kind of EXTENSION_KINDS) {
    const kindDir = join(root, 'extensions', kind);
    for (const entry of readdirSync(kindDir, { withFileTypes: true })) {
      const dir = join(kindDir, entry.name);
      if (!entry.isDirectory() || !existsSync(join(dir, 'package.json'))) continue;
      const pkg = JSON.parse(readFileSync(join(dir, 'package.json'), 'utf8'));
      found.push({ kind, name: entry.name, dir, pkg });
    }
  }
  return found;
}

/** Everything wrong with a package.json's metadata; an empty list means it's valid. */
function metadataProblems(kind: string, name: string, pkg: Record<string, any>): string[] {
  const problems: string[] = [];
  if (!/^\d+\.\d+\.\d+$/.test(pkg.version ?? '')) problems.push('version must be x.y.z');
  if (!String(pkg.author ?? '').startsWith('Merito')) problems.push('author must be Merito');
  if (pkg.repository?.directory !== `extensions/${kind}/${name}`) {
    problems.push(`repository.directory must be extensions/${kind}/${name}`);
  }
  const m = pkg.merito;
  if (typeof m !== 'object' || m === null) return [...problems, 'merito block is missing'];
  if (m.pluginType !== kind) problems.push(`merito.pluginType must be ${kind}`);
  if (!STATUSES.includes(m.status)) problems.push(`merito.status must be one of ${STATUSES}`);
  if (m.feature !== undefined && !/^F\d+$/.test(m.feature)) {
    problems.push('merito.feature must look like F6');
  }
  const items = m.workItems;
  if (!Array.isArray(items) || items.length === 0) {
    problems.push('merito.workItems must list at least one work item');
  } else if (!items.every((id: string) => WORK_ITEM.test(id) || id === '__WORK_ITEM__')) {
    problems.push('merito.workItems must be us#, qs# or defect# IDs');
  }
  const testing = m.testing;
  if (!TESTING_LEVELS.includes(testing?.level)) {
    problems.push(`merito.testing.level must be one of ${TESTING_LEVELS}`);
  } else if (testing.level === 'tenant-verified') {
    const v = testing.lastVerified;
    if (!/^\d{4}-\d{2}-\d{2}$/.test(v?.date ?? '') || typeof v?.sdpVersion !== 'string') {
      problems.push('tenant-verified plugins need testing.lastVerified with date and sdpVersion');
    }
  }
  return problems;
}

describe('plugin metadata', () => {
  beforeEach(async ({ annotate }) => {
    await annotate('us#19018', 'work_item');
  });

  it('gives every plugin valid metadata in its package.json', () => {
    const all = plugins();
    expect(all.length).toBeGreaterThan(0);
    for (const { kind, name, pkg } of all) {
      expect(metadataProblems(kind, name, pkg), `${kind}/${name}`).toEqual([]);
    }
  });

  it('gives every template metadata that create-plugin fills in', () => {
    for (const kind of EXTENSION_KINDS) {
      const pkg = JSON.parse(readFileSync(join(root, 'templates', kind, 'package.json'), 'utf8'));
      expect(metadataProblems(kind, '__NAME__', pkg), kind).toEqual([]);
      expect(pkg.merito.status, kind).toBe('experimental');
    }
  });

  it('reports invalid metadata clearly', () => {
    const problems = metadataProblems('sidebar', 'demo', {
      version: '1',
      merito: { pluginType: 'grid-tab', status: 'done', workItems: [], testing: { level: 'x' } },
    });
    expect(problems).toEqual([
      'version must be x.y.z',
      'author must be Merito',
      'repository.directory must be extensions/sidebar/demo',
      'merito.pluginType must be sidebar',
      `merito.status must be one of ${STATUSES}`,
      'merito.workItems must list at least one work item',
      `merito.testing.level must be one of ${TESTING_LEVELS}`,
    ]);
    expect(
      metadataProblems('sidebar', 'demo', {
        version: '1.0.0',
        author: 'Merito',
        repository: { directory: 'extensions/sidebar/demo' },
        merito: {
          pluginType: 'sidebar',
          status: 'active',
          feature: 'six',
          workItems: ['story 1'],
          testing: { level: 'tenant-verified' },
        },
      }),
    ).toEqual([
      'merito.feature must look like F6',
      'merito.workItems must be us#, qs# or defect# IDs',
      'tenant-verified plugins need testing.lastVerified with date and sdpVersion',
    ]);
    expect(metadataProblems('sidebar', 'demo', {})).toContain('merito block is missing');
  });

  it('builds a merito-plugin.json for the bundle from package.json and git', () => {
    const dir = join(root, 'extensions', 'sidebar', 'story-readiness');
    const out = execFileSync(
      'node',
      [join(root, '.github', 'scripts', 'plugin-build-info.mjs'), dir],
      {
        encoding: 'utf8',
      },
    );
    const info = JSON.parse(out);
    expect(info).toMatchObject({
      plugin: 'merito-sidebar-story-readiness',
      package: '@merito-sdp-amplifiers/sidebar-story-readiness',
      version: '0.1.0',
      pluginType: 'sidebar',
      status: 'active',
      feature: 'F6',
      source: 'extensions/sidebar/story-readiness',
      license: 'Apache-2.0',
    });
    expect(info.commit).toMatch(/^[0-9a-f]{12}$/);
    expect(info.lastChanged).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    expect(Number.isNaN(Date.parse(info.builtAt))).toBe(false);
  });
});
