import { beat, covers, expect, openPlugin, test } from '../support/harness.ts';

test.describe('Feature Work Items', () => {
  test(
    "groups the selected features' work items and opens one in SDP",
    covers('us#22018', 'us#19008'),
    async ({ page }) => {
      const plugin = await openPlugin(page, 'sidebar', 'feature-work-items', {
        entityType: 'feature',
        entityIds: ['2001', '2002'],
        rest: [
          {
            path: 'features',
            body: {
              data: [
                { id: 2001, name: 'Self-service checkout' },
                { id: 2002, name: 'Saved cards' },
              ],
            },
          },
          {
            path: 'work_items',
            body: {
              data: [
                {
                  id: 1001,
                  name: 'Pay with a saved card',
                  subtype: 'story',
                  phase: { id: 1, name: 'In Progress' },
                  story_points: 3,
                  parent: { id: 2001 },
                },
                {
                  id: 1002,
                  name: 'Receipt by email',
                  subtype: 'story',
                  phase: { id: 1, name: 'New' },
                  story_points: 2,
                  parent: { id: 2001 },
                },
                {
                  id: 7001,
                  name: 'Card rejected at checkout',
                  subtype: 'defect',
                  phase: { id: 2, name: 'Opened' },
                  parent: { id: 2002 },
                },
                {
                  id: 3001,
                  name: 'Load test checkout',
                  subtype: 'quality_story',
                  phase: { id: 1, name: 'New' },
                  story_points: 1,
                  parent: { id: 2002 },
                },
              ],
              total_count: 4,
            },
          },
        ],
      });
      const panel = plugin.frame;
      await expect(panel.locator('.summary')).toContainText(
        '2 stories · 1 defect · 1 quality story',
      );
      await expect(panel.getByRole('heading', { name: /Self-service checkout/ })).toBeVisible();
      await beat(page, 1500);
      await panel.getByRole('button', { name: '7001' }).click();
      expect((await plugin.event('octane_display_entity')).data).toMatchObject({
        entity_type: 'work_item',
        entity_id: '7001',
      });
      await beat(page, 1000);
    },
  );

  test(
    'follows the selection to another feature',
    covers('us#22018', 'us#19008'),
    async ({ page }) => {
      const plugin = await openPlugin(page, 'sidebar', 'feature-work-items', {
        entityType: 'feature',
        entityIds: ['2001'],
        rest: [
          { path: 'features', body: { data: [{ id: 2001, name: 'Self-service checkout' }] } },
          { path: 'work_items', body: { data: [], total_count: 0 } },
        ],
      });
      await expect(plugin.frame.getByText('No work items yet.')).toBeVisible();
      plugin.reply({ path: 'features', body: { data: [{ id: 2002, name: 'Saved cards' }] } });
      await plugin.select(['2002']);
      await expect(plugin.frame.getByRole('heading', { name: /Saved cards/ })).toBeVisible();
    },
  );
});
