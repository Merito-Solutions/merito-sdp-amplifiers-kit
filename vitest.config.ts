import { relative } from 'node:path';
import { defineConfig } from 'vitest/config';
import { junitClassname } from './tests/support/junit-classname.ts';

// One Vitest project per workspace area. JUnit results go to test-results/ for SDP, with class
// names that follow docs/conventions/testing.md. A test declares the work item it covers with
// annotate('<us|qs|defect>#<id>', 'work_item'), which becomes a JUnit property that the SDP
// Integration workflow uses to link the test to that work item.
export default defineConfig({
  test: {
    projects: [
      'packages/*/vitest.config.ts',
      'extensions/*/*/vitest.config.ts',
      'tests/vitest.config.ts',
    ],
    reporters: [
      'default',
      [
        'junit',
        {
          outputFile: 'test-results/vitest-junit.xml',
          // filepath is absolute; class names are based on the path from the repo root.
          classnameTemplate: ({ filepath }: { filepath: string }) =>
            junitClassname(relative(import.meta.dirname, filepath)),
        },
      ],
    ],
    coverage: {
      provider: 'v8',
      include: ['packages/*/src/**', 'extensions/*/*/src/**'],
      // main*.ts only wires an extension's pages to the real DOM; its logic lives in tested modules.
      exclude: ['**/*.test.ts', '**/src/testing/index.ts', 'extensions/*/*/src/main*.ts'],
      reporter: ['text', 'json-summary'],
      reportsDirectory: 'coverage',
    },
  },
});
