import { defineConfig } from 'vitest/config';

// One Vitest project per workspace area. JUnit output and class naming are added with
// the CI toolchain (us#22004); see docs/conventions/testing.md.
export default defineConfig({
  test: {
    projects: [
      'packages/*/vitest.config.ts',
      'extensions/*/*/vitest.config.ts',
      'tests/vitest.config.ts',
    ],
  },
});
