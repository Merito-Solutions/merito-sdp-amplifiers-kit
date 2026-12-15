#!/usr/bin/env node
// Limits a built plugin to chosen workspaces (us#23011).
//
//   MERITO_PLUGIN_WORKSPACES=1001,1002 node .github/scripts/scope-workspaces.mjs extensions/sidebar/story-readiness/dist
//
// Adds SDP's "workspaces" allow-list to the built action-configuration.json, so a broken plugin can
// only affect those workspaces. The IDs come from the environment or an untracked .env, never from
// committed files, so the public repo and its CI bundles carry no workspace IDs. With no value set the
// configuration is left as it is.
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const KEY = 'MERITO_PLUGIN_WORKSPACES';

/** The workspace list from the environment, or from KEY=... in .env. */
export function workspaceSetting(env = process.env, envFile = '.env') {
  if (env[KEY] !== undefined) return env[KEY];
  if (!existsSync(envFile)) return undefined;
  const line = readFileSync(envFile, 'utf8')
    .split(/\r?\n/)
    .find((l) => l.startsWith(`${KEY}=`));
  return line?.slice(KEY.length + 1);
}

/** Parses "1001, 1002" into [1001, 1002]; an empty value means no scoping. */
export function parseWorkspaces(value) {
  const parts = (value ?? '')
    .split(',')
    .map((p) => p.trim())
    .filter(Boolean);
  for (const part of parts) {
    if (!/^[1-9]\d*$/.test(part)) throw new Error(`${KEY}: "${part}" is not a workspace ID`);
  }
  return [...new Set(parts.map(Number))];
}

/** Returns the configuration limited to the workspaces, or unchanged when there are none. */
export function scopeConfiguration(config, workspaces) {
  if (workspaces.length === 0) return config;
  if (config.exclude_workspaces !== undefined) {
    throw new Error(`${config.name}: SDP refuses "workspaces" together with "exclude_workspaces"`);
  }
  return { ...config, workspaces };
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const dist = process.argv[2];
  if (!dist) {
    console.error(
      'scope-workspaces: give the built plugin folder, such as extensions/sidebar/story-readiness/dist',
    );
    process.exit(1);
  }
  try {
    const workspaces = parseWorkspaces(workspaceSetting());
    if (workspaces.length > 0) {
      const file = join(dist, 'action-configuration.json');
      const config = JSON.parse(readFileSync(file, 'utf8'));
      writeFileSync(file, `${JSON.stringify(scopeConfiguration(config, workspaces), null, 2)}\n`);
      console.log(`SCOPE ${config.name}: limited to ${workspaces.length} workspace(s)`);
    }
  } catch (error) {
    console.error(error.message);
    process.exit(1);
  }
}
