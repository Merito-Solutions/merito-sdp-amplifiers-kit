#!/usr/bin/env node
// Prints the merito-plugin.json that goes into a plugin's bundle (us#19018).
//
//   node .github/scripts/plugin-build-info.mjs extensions/sidebar/story-readiness
//
// Everything comes from the plugin's package.json and git, so a deployed bundle says which plugin,
// version and commit it was built from. SDP drops unknown keys from action-configuration.json, so the
// build info travels as its own file in the zip.
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

const dir = process.argv[2];
if (!dir) {
  console.error(
    'plugin-build-info: give the plugin folder, such as extensions/sidebar/story-readiness',
  );
  process.exit(1);
}

const pkg = JSON.parse(readFileSync(join(dir, 'package.json'), 'utf8'));
const action = JSON.parse(readFileSync(join(dir, 'action-configuration.json'), 'utf8'));

/** A git value, or undefined outside a git checkout. */
function git(...args) {
  try {
    return execFileSync('git', args, {
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'ignore'],
    }).trim();
  } catch {
    return undefined;
  }
}

const merito = pkg.merito ?? {};
const info = {
  plugin: action.name,
  title: action.title,
  package: pkg.name,
  version: pkg.version,
  pluginType: merito.pluginType,
  status: merito.status,
  feature: merito.feature,
  workItems: merito.workItems,
  testing: merito.testing,
  commit: git('rev-parse', '--short=12', 'HEAD'),
  lastChanged: git('log', '-1', '--format=%cs', '--', dir) || undefined,
  builtAt: new Date().toISOString(),
  source: pkg.repository?.directory,
  license: pkg.license,
  author: pkg.author,
};

process.stdout.write(`${JSON.stringify(info, null, 2)}\n`);
