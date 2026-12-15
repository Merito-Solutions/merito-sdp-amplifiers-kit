import { beforeEach, describe, expect, it } from 'vitest';
import { junitClassname } from '../support/junit-classname.ts';

describe('JUnit class names for SDP', () => {
  beforeEach(async ({ annotate }) => {
    await annotate('us#22004', 'work_item');
  });

  it('names SDK tests platform.sdk', () => {
    expect(junitClassname('packages/sdk/src/extension-kinds.test.ts')).toBe(
      'platform.sdk.component',
    );
  });

  it('names repository tests platform.repo-safety', () => {
    expect(junitClassname('tests/platform/workspace-layout.test.ts')).toBe(
      'platform.repo-safety.component',
    );
  });

  it('names extension tests by kind and extension', () => {
    expect(junitClassname('extensions/sidebar/story-readiness/src/score.test.ts')).toBe(
      'sidebar.story-readiness.component',
    );
  });

  it('takes the layer from the file name', () => {
    expect(junitClassname('extensions/grid-tab/related-defects/src/load.api.test.ts')).toBe(
      'grid-tab.related-defects.api',
    );
    expect(junitClassname('extensions/sidebar/traceability/e2e/panel.ui.test.ts')).toBe(
      'sidebar.traceability.ui',
    );
  });

  it('accepts Windows paths', () => {
    expect(junitClassname('packages\\sdk\\src\\index.test.ts')).toBe('platform.sdk.component');
  });

  it('names Playwright browser tests by plugin, in the ui layer', async ({ annotate }) => {
    await annotate('us#20024', 'work_item');
    expect(junitClassname('tests/browser/sidebar/wsjf.browser.ts')).toBe('sidebar.wsjf.ui');
    expect(junitClassname('tests/browser/harness.browser.ts')).toBe('platform.browser-harness.ui');
  });
});
