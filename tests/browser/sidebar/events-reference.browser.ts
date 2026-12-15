import { beat, covers, expect, openPlugin, test } from '../support/harness.ts';

test.describe('Events Reference', () => {
  test(
    'shows the URL tokens and sends each event to SDP',
    covers('us#22018', 'us#19006'),
    async ({ page }) => {
      const plugin = await openPlugin(page, 'sidebar', 'events-reference', {
        entityType: 'story',
        entityIds: ['1001'],
        tokens: { context_release: '4001' },
        settings: { text: 'Saved earlier' },
      });
      const panel = plugin.frame;
      await expect(panel.locator('dd').filter({ hasText: '4001' })).toBeVisible();
      await expect(panel.locator('dd').filter({ hasText: 'demo.user@example.com' })).toBeVisible();
      await beat(page);

      const sends = [
        ['Refresh selected', 'octane_refresh_entity'],
        ['Refresh list', 'octane_refresh_list'],
        ['Open first selected', 'octane_display_entity'],
        ['Select first selected', 'octane_select_entity'],
        ['Announce as added', 'octane_entity_was_added'],
        ['Save settings', 'octane_update_settings'],
      ] as const;
      for (const [label, event] of sends) {
        await panel.getByRole('button', { name: label }).click();
        await plugin.event(event);
        await beat(page, 400);
      }
      await panel.getByRole('button', { name: 'Read settings' }).click();
      await expect(panel.locator('.log')).toContainText('octane_read_settings replied:');
      await expect(panel.locator('.log')).toContainText('Saved by Events Reference');
      expect((await plugin.event('octane_read_settings')).data).toMatchObject({
        panel_id: 'harness-panel',
      });
      await beat(page, 1500);
    },
  );
});
