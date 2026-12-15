import { beat, covers, expect, openPlugin, test } from '../support/harness.ts';

test.describe('Context Inspector', () => {
  test(
    'shows the context SDP passes and follows the selection',
    covers('us#22018'),
    async ({ page }) => {
      const plugin = await openPlugin(page, 'sidebar', 'context-inspector', {
        entityType: 'story',
        entityIds: ['1001'],
      });
      await expect(plugin.frame.getByText('1001').first()).toBeVisible();
      await beat(page);
      await plugin.select(['1001', '1002', '1003']);
      await expect(plugin.frame.getByText('1003').first()).toBeVisible();
      await beat(page, 1500);
    },
  );
});
