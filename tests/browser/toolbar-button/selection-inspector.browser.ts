import { beat, covers, expect, openPlugin, test } from '../support/harness.ts';

test.describe('Selection Inspector', () => {
  test(
    'opens as a dialog, titles it and closes it when done',
    covers('us#22018'),
    async ({ page }) => {
      const plugin = await openPlugin(page, 'toolbar-button', 'selection-inspector', {
        entityType: 'story',
        entityIds: ['1001', '1002'],
        dialog: true,
      });
      await expect(
        plugin.frame.getByRole('heading', { name: 'Selection Inspector' }),
      ).toBeVisible();
      await plugin.event('octane_set_dialog_title');
      await beat(page, 1500);
      await plugin.frame.getByRole('button', { name: 'Done' }).click();
      await plugin.event('octane_close_dialog');
      await beat(page);
    },
  );
});
