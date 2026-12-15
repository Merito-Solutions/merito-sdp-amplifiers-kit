import { readdirSync } from 'node:fs';
import { resolve } from 'node:path';
import {
  covers,
  expect,
  openPlugin,
  pluginUrl,
  readConfiguration,
  TOKENS,
  test,
} from './support/harness.ts';

const ROOT = resolve(import.meta.dirname, '../..');
// Plugins with a page of their own: every sidebar and toolbar button.
const PAGES = ['sidebar', 'toolbar-button'].flatMap((kind) =>
  readdirSync(resolve(ROOT, 'extensions', kind), { withFileTypes: true })
    .filter((entry) => entry.isDirectory())
    .map((entry) => ({ kind, name: entry.name })),
);

test.describe('Browser test harness', () => {
  for (const { kind, name } of PAGES) {
    test(
      `fills every URL token of ${kind}/${name} and serves its page`,
      covers('us#20024'),
      async ({ request }) => {
        const values = {
          ...TOKENS,
          bundle_url: `/plugins/${kind}/${name}`,
          octane_url: 'http://x/sdp',
          entity_type: 'story',
          entity_ids: '1',
        };
        const url = pluginUrl(kind, name, values);
        expect(url).not.toMatch(/\{[a-z_]+\}/);
        const response = await request.get(url.split('?')[0] as string);
        expect(response.status(), `${readConfiguration(kind, name).title} page`).toBe(200);
      },
    );
  }

  test('rejects a URL token SDP does not have', covers('us#20024'), () => {
    expect(() => pluginUrl('sidebar', 'wsjf', {})).toThrow('unknown URL token {bundle_url}');
  });

  test(
    'records events and follows selection changes like SDP',
    covers('us#20024'),
    async ({ page }) => {
      const plugin = await openPlugin(page, 'sidebar', 'context-inspector', {
        entityType: 'story',
        entityIds: ['1001'],
      });
      await expect(plugin.frame.getByText('1001').first()).toBeVisible();
      await plugin.select(['1002', '1003']);
      await expect(page.locator('#selection')).toContainText('story 1002');
      await expect(plugin.frame.getByText('1002').first()).toBeVisible();
    },
  );
});
