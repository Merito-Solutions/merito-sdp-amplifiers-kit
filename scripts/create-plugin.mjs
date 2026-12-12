#!/usr/bin/env node
// Generates a new Amplifier from a template (us#21011).
//
//   pnpm create-plugin <name> --work-item us#123 [--title "My Plugin"] [--kind sidebar] [--out <dir>]
//
// <name> is the folder and package name, in lowercase with hyphens. --work-item is the SDP story the
// generated tests cover. The plugin goes in extensions/<kind>/<name>/ unless --out is given.
import { cpSync, existsSync, readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { join, relative, resolve } from 'node:path';
import { parseArgs } from 'node:util';

const root = resolve(import.meta.dirname, '..');
const KINDS = ['sidebar', 'toolbar-button', 'grid-tab', 'aviator-chip', 'scripted-widget'];

function fail(message) {
  console.error(`create-plugin: ${message}`);
  process.exit(1);
}

const { values, positionals } = parseArgs({
  allowPositionals: true,
  options: {
    kind: { type: 'string', default: 'sidebar' },
    title: { type: 'string' },
    'work-item': { type: 'string' },
    out: { type: 'string' },
  },
});

const [name] = positionals;
if (!name || !/^[a-z][a-z0-9]*(-[a-z0-9]+)*$/.test(name)) {
  fail('give a plugin name in lowercase with hyphens, such as story-readiness');
}
if (!KINDS.includes(values.kind)) {
  fail(`unknown kind "${values.kind}"; available: ${KINDS.join(', ')}`);
}
const workItem = values['work-item'];
if (!workItem || !/^(us|qs|defect)#\d+$/.test(workItem)) {
  fail('give the SDP work item the tests cover, such as --work-item us#123');
}
const title =
  values.title ??
  name
    .split('-')
    .map((w) => w[0].toUpperCase() + w.slice(1))
    .join(' ');
if (/[<>"\\`$]/.test(title)) {
  fail('the title cannot contain < > " \\ ` or $');
}

const target = resolve(values.out ?? join(root, 'extensions', values.kind, name));
if (existsSync(target)) {
  fail(`${relative(root, target)} already exists`);
}

const template = join(root, 'templates', values.kind);
cpSync(template, target, { recursive: true });

const replacements = { __NAME__: name, __TITLE__: title, __WORK_ITEM__: workItem };
function fill(dir) {
  for (const entry of readdirSync(dir)) {
    const path = join(dir, entry);
    if (statSync(path).isDirectory()) {
      fill(path);
      continue;
    }
    let text = readFileSync(path, 'utf8');
    for (const [token, value] of Object.entries(replacements)) {
      text = text.replaceAll(token, value);
    }
    writeFileSync(path, text);
  }
}
fill(target);

const where = relative(root, target);
console.log(`Created ${where}. Next:
  pnpm install
  pnpm --dir ${where} test
  pnpm --dir ${where} bundle`);
