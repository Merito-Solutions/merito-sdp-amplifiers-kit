/**
 * Writes Playwright results as JUnit for SDP (us#20024), in the same shape as the Vitest results:
 * class names from docs/conventions/testing.md (<kind>.<name>.ui) and a work_item property per
 * covered story, which the SDP Integration workflow uses to link the test. It also copies each
 * test's video to demo-videos/<class>--<test>.webm, ready to share.
 */
import {
  copyFileSync,
  existsSync,
  mkdirSync,
  readdirSync,
  unlinkSync,
  writeFileSync,
} from 'node:fs';
import { dirname, relative, resolve } from 'node:path';
import type { FullResult, Reporter, TestCase, TestResult } from '@playwright/test/reporter';
import { junitClassname } from '../../support/junit-classname.ts';

const ROOT = resolve(import.meta.dirname, '../../..');

const xml = (value: string) =>
  value.replace(
    /[<>&"']/g,
    (c) => ({ '<': '&lt;', '>': '&gt;', '&': '&amp;', '"': '&quot;', "'": '&apos;' })[c] as string,
  );
// Removes the ANSI colors Playwright puts in error messages.
const ESC = String.fromCharCode(27);
const plain = (value: string) =>
  value
    .split(ESC)
    .map((part, i) => (i === 0 ? part : part.replace(/^\[[0-9;]*m/, '')))
    .join('');
const slug = (value: string) =>
  value
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');

interface Case {
  readonly classname: string;
  readonly name: string;
  readonly seconds: number;
  readonly status: TestResult['status'];
  readonly error: string | undefined;
  readonly workItems: string[];
}

export default class JunitReporter implements Reporter {
  private readonly cases = new Map<string, Case>();
  private readonly outputFile: string;
  private readonly videoDir: string;

  constructor(options: { outputFile?: string; videoDir?: string } = {}) {
    this.outputFile = resolve(ROOT, options.outputFile ?? 'test-results/playwright-junit.xml');
    this.videoDir = resolve(ROOT, options.videoDir ?? 'demo-videos');
  }

  onBegin(): void {
    // Each run's videos replace the last run's.
    if (!existsSync(this.videoDir)) return;
    for (const file of readdirSync(this.videoDir)) {
      if (file.endsWith('.webm')) unlinkSync(resolve(this.videoDir, file));
    }
  }

  onTestEnd(test: TestCase, result: TestResult): void {
    const classname = junitClassname(relative(ROOT, test.location.file));
    const name = test.titlePath().slice(3).join(' › ');
    // Retries replace the earlier result.
    this.cases.set(test.id, {
      classname,
      name,
      seconds: result.duration / 1000,
      status: result.status,
      error: result.error ? plain(result.error.message ?? String(result.error.value)) : undefined,
      workItems: test.annotations
        .filter((a) => a.type === 'work_item')
        .map((a) => a.description ?? ''),
    });
    const video = result.attachments.find((a) => a.name === 'video' && a.path);
    if (
      video?.path &&
      existsSync(video.path) &&
      result.status === 'passed' &&
      !classname.startsWith('platform.')
    ) {
      mkdirSync(this.videoDir, { recursive: true });
      copyFileSync(video.path, resolve(this.videoDir, `${classname}--${slug(name)}.webm`));
    }
  }

  onEnd(_result: FullResult): void {
    const bySuite = new Map<string, Case[]>();
    for (const c of this.cases.values()) {
      bySuite.set(c.classname, [...(bySuite.get(c.classname) ?? []), c]);
    }
    const suites = [...bySuite].map(([suite, cases]) => {
      const failures = cases.filter((c) => c.status === 'failed' || c.status === 'timedOut').length;
      const skipped = cases.filter((c) => c.status === 'skipped').length;
      const seconds = cases.reduce((t, c) => t + c.seconds, 0);
      const body = cases
        .map((c) => {
          const props = c.workItems.length
            ? `<properties>${c.workItems.map((w) => `<property name="work_item" value="${xml(w)}"/>`).join('')}</properties>`
            : '';
          const outcome =
            c.status === 'skipped'
              ? '<skipped/>'
              : c.status === 'failed' || c.status === 'timedOut' || c.status === 'interrupted'
                ? `<failure message="${xml((c.error ?? c.status).split('\n')[0] ?? '')}">${xml(c.error ?? c.status)}</failure>`
                : '';
          return `    <testcase classname="${xml(c.classname)}" name="${xml(c.name)}" time="${c.seconds.toFixed(3)}">${props}${outcome}</testcase>`;
        })
        .join('\n');
      return `  <testsuite name="${xml(suite)}" tests="${cases.length}" failures="${failures}" skipped="${skipped}" time="${seconds.toFixed(3)}">\n${body}\n  </testsuite>`;
    });
    mkdirSync(dirname(this.outputFile), { recursive: true });
    writeFileSync(
      this.outputFile,
      `<?xml version="1.0" encoding="UTF-8"?>\n<testsuites name="playwright">\n${suites.join('\n')}\n</testsuites>\n`,
    );
  }

  printsToStdio(): boolean {
    return false;
  }
}
