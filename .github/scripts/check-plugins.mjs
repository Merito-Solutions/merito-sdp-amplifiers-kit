#!/usr/bin/env node
// Checks plugin configurations before anything can be bundled or deployed (us#23004).
//
//   node .github/scripts/check-plugins.mjs                       # every plugin and template
//   node .github/scripts/check-plugins.mjs <type> <name> <file>  # one built action-configuration.json
//
// Each configuration is checked with the SDK's validator for its type (packages/sdk/src/action-config.ts):
// the rules in OpenText's help and the ones SDP's External action editor enforced in tenant testing.
// A configuration SDP accepts can still break SDP screens: the first scripted widget uploaded fine,
// then blocked the editor and broke every dashboard (defect#22014). So a failure here stops CI and the
// bundle step. Parked plugins are never bundled; their problems are listed but don't fail the check.
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join, relative } from 'node:path';
import { pathToFileURL } from 'node:url';
import { validatePlugin } from '../../packages/sdk/src/action-config.ts';
import { EXTENSION_KINDS } from '../../packages/sdk/src/extension-kinds.ts';

const root = join(import.meta.dirname, '..', '..');

const readJson = (file) => JSON.parse(readFileSync(file, 'utf8'));

/** Problems with one configuration file, including JSON that doesn't parse. */
export function checkFile(kind, file, expectedName) {
  let config;
  try {
    config = readJson(file);
  } catch (error) {
    return [`not valid JSON: ${error.message}`];
  }
  return validatePlugin(kind, config, { expectedName });
}

/**
 * Every committed plugin and template, checked. A template counts as parked when every plugin of its
 * type is parked, since what it generates would be too.
 */
export function checkAll(base = root) {
  const results = [];
  for (const kind of EXTENSION_KINDS) {
    const kindDir = join(base, 'extensions', kind);
    const plugins = existsSync(kindDir)
      ? readdirSync(kindDir, { withFileTypes: true }).filter((e) =>
          existsSync(join(kindDir, e.name, 'action-configuration.json')),
        )
      : [];
    let parkedCount = 0;
    for (const entry of plugins) {
      const dir = join(kindDir, entry.name);
      const pkgFile = join(dir, 'package.json');
      const parked = existsSync(pkgFile) && readJson(pkgFile).merito?.status === 'parked';
      if (parked) parkedCount++;
      const file = join(dir, 'action-configuration.json');
      results.push({
        kind,
        file: relative(base, file),
        parked,
        problems: checkFile(kind, file, `merito-${kind}-${entry.name}`),
      });
    }
    const template = join(base, 'templates', kind, 'action-configuration.json');
    if (existsSync(template)) {
      results.push({
        kind,
        file: relative(base, template),
        parked: plugins.length > 0 && parkedCount === plugins.length,
        problems: checkFile(kind, template, `merito-${kind}-__NAME__`),
      });
    }
  }
  return results;
}

function report(results) {
  let failures = 0;
  for (const { file, parked, problems } of results) {
    if (problems.length === 0) {
      console.log(`OK      ${file}`);
      continue;
    }
    if (!parked) failures++;
    console.log(
      `${parked ? 'PARKED' : 'FAIL  '}  ${file}${parked ? ' (not bundled; fix before un-parking)' : ''}`,
    );
    for (const problem of problems) console.log(`          - ${problem}`);
  }
  return failures;
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  const [kind, name, file] = process.argv.slice(2);
  if (kind !== undefined) {
    if (!EXTENSION_KINDS.includes(kind) || !name || !file) {
      console.error('Usage: check-plugins.mjs [<type> <name> <action-configuration.json>]');
      process.exit(2);
    }
    const failures = report([
      { file, parked: false, problems: checkFile(kind, file, `merito-${kind}-${name}`) },
    ]);
    process.exit(failures ? 1 : 0);
  }
  const results = checkAll();
  const failures = report(results);
  const parked = results.filter((r) => r.parked && r.problems.length > 0).length;
  const passed = results.length - failures - parked;
  console.log(
    `${passed} passed, ${failures} failed, ${parked} parked with problems.` +
      (failures ? ' Fix the failures before bundling or deploying.' : ''),
  );
  process.exit(failures ? 1 : 0);
}
