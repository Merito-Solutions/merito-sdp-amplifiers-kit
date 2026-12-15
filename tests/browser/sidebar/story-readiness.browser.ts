import { beat, covers, expect, openPlugin, test } from '../support/harness.ts';

const story = {
  id: 1001,
  name: 'Customer can pay with a saved card',
  description:
    '<p>As a returning customer, I want to pay with a saved card so checkout is faster.</p>',
  story_points: null,
  phase: { id: 1, name: 'New' },
};

test.describe('Story Readiness', () => {
  test(
    'flags a story that is not ready and saves an estimate',
    covers('us#22018'),
    async ({ page }) => {
      const plugin = await openPlugin(page, 'sidebar', 'story-readiness', {
        entityType: 'story',
        entityIds: ['1001'],
        rest: [
          { path: 'stories/1001', body: story },
          { path: 'tests', body: { data: [{ id: 5 }], total_count: 1 } },
          { method: 'PUT', path: 'stories/1001', body: { id: 1001 } },
        ],
      });
      const panel = plugin.frame;
      await expect(panel.getByText('Not ready').first()).toBeVisible();
      await beat(page, 1500);

      plugin.reply({ path: 'stories/1001', body: { ...story, story_points: 3 } });
      await panel.getByLabel('Story points').fill('3');
      await beat(page, 500);
      await panel.getByRole('button', { name: 'Save estimate' }).click();

      await expect(panel.getByRole('button', { name: 'Save estimate' })).toHaveCount(0);
      expect(plugin.requests.find((r) => r.method === 'PUT')?.body).toEqual({ story_points: 3 });
      expect((await plugin.event('octane_refresh_entity')).data).toMatchObject({
        entity_ids: ['1001'],
      });
      await beat(page, 1500);
    },
  );

  test(
    'adds an acceptance criteria heading without losing the description',
    covers('us#22018'),
    async ({ page }) => {
      const plugin = await openPlugin(page, 'sidebar', 'story-readiness', {
        entityType: 'story',
        entityIds: ['1001'],
        rest: [
          { path: 'stories/1001', body: { ...story, story_points: 3 } },
          { path: 'tests', body: { data: [], total_count: 0 } },
          { method: 'PUT', path: 'stories/1001', body: { id: 1001 } },
        ],
      });
      await plugin.frame.getByRole('button', { name: 'Add acceptance criteria' }).click();
      await expect.poll(() => plugin.requests.some((r) => r.method === 'PUT')).toBe(true);
      const body = plugin.requests.find((r) => r.method === 'PUT')?.body as { description: string };
      expect(body.description.startsWith(story.description)).toBe(true);
      expect(body.description).toContain('Acceptance criteria');
    },
  );
});

test.describe('Story Readiness on a defect', () => {
  test(
    'says the panel is for user stories instead of showing an error',
    covers('defect#19026'),
    async ({ page }) => {
      const plugin = await openPlugin(page, 'sidebar', 'story-readiness', {
        entityType: 'work_item',
        entityIds: ['2002'],
        rest: [
          { path: 'tests', body: { data: [], total_count: 0 } },
          {
            path: 'stories/2002',
            status: 404,
            body: { error_code: 'platform.entity_not_found' },
          },
          { path: 'work_items/2002', body: { id: 2002, subtype: 'defect' } },
        ],
      });
      await expect(
        plugin.frame.getByText('Story Readiness checks user stories. Item 2002 is a defect.'),
      ).toBeVisible();
      await expect(plugin.frame.getByRole('alert')).toHaveCount(0);
      await beat(page, 1500);
    },
  );
});
