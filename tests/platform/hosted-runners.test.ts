import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { beforeEach, describe, expect, it } from 'vitest';

// Security control 4 of the self-hosted runner platform (us#19029): this public repo's workflows run on
// GitHub-hosted runners only, so code from a pull request can never reach Merito's self-hosted runners.
// The copyable templates in docs/integration/templates follow the same rule.

const root = join(import.meta.dirname, '..', '..');
const folders = [
  join(root, '.github', 'workflows'),
  join(root, 'docs', 'integration', 'templates'),
];
const HOSTED = /^(ubuntu|windows|macos)-[a-z0-9.-]+$/;

const workflows = folders.flatMap((dir) =>
  readdirSync(dir)
    .filter((name) => /\.ya?ml$/.test(name))
    .map((name) => ({
      file: join(dir, name).slice(root.length + 1),
      text: readFileSync(join(dir, name), 'utf8'),
    })),
);

/** Every runs-on value in a workflow, as written: `runs-on: x`, `runs-on: [a, b]` or a block list. */
function runsOn(text: string): string[][] {
  const lines = text.split('\n');
  const values: string[][] = [];
  lines.forEach((line, i) => {
    const match = /^\s*runs-on:\s*(.*?)\s*(#.*)?$/.exec(line);
    if (!match) return;
    const value = match[1] ?? '';
    if (value === '') {
      const items: string[] = [];
      for (const next of lines.slice(i + 1)) {
        const item = /^\s*-\s*(.+?)\s*$/.exec(next);
        if (!item) break;
        items.push(item[1] ?? '');
      }
      values.push(items);
    } else if (value.startsWith('[')) {
      values.push(
        value
          .replace(/^\[|\]$/g, '')
          .split(',')
          .map((label) => label.trim()),
      );
    } else {
      values.push([value]);
    }
  });
  return values.map((labels) => labels.map((label) => label.replace(/^['"]|['"]$/g, '')));
}

describe('GitHub-hosted runners only', () => {
  beforeEach(async ({ annotate }) => {
    await annotate('us#19029', 'work_item');
  });

  it('finds the workflows to check', () => {
    expect(workflows.map((w) => w.file)).toContain('.github/workflows/ci.yml');
  });

  it('runs every job on a GitHub-hosted runner label', () => {
    for (const { file, text } of workflows) {
      for (const labels of runsOn(text)) {
        expect(labels, `${file}: runs-on ${JSON.stringify(labels)}`).toHaveLength(1);
        expect(
          labels[0],
          `${file}: runs-on must be a GitHub-hosted label such as ubuntu-latest`,
        ).toMatch(HOSTED);
      }
    }
  });

  it('never names a self-hosted runner outside comments', () => {
    for (const { file, text } of workflows) {
      const code = text
        .split('\n')
        .filter((line) => !/^\s*#/.test(line))
        .join('\n');
      expect(code, file).not.toMatch(/self-hosted|merito-cicd/);
    }
  });

  it('recognizes self-hosted labels in every runs-on form', () => {
    expect(runsOn('    runs-on: [merito-cicd]')).toEqual([['merito-cicd']]);
    expect(runsOn('    runs-on: self-hosted')).toEqual([['self-hosted']]);
    expect(runsOn('    runs-on:\n      - self-hosted\n      - linux\n')).toEqual([
      ['self-hosted', 'linux'],
    ]);
    expect(runsOn("    runs-on: 'ubuntu-latest' # hosted")).toEqual([['ubuntu-latest']]);
  });
});
