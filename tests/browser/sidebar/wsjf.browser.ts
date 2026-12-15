import { beat, covers, expect, openPlugin, test } from '../support/harness.ts';

const feature = {
  id: 20003,
  name: 'Self-service checkout',
  business_value: 8,
  time_criticality: 5,
  rroe: 3,
  job_size: 4,
  wsjf_score: 4,
};

test.describe('WSJF', () => {
  test(
    'scores a feature and saves a new job size',
    covers('us#22018', 'us#19007'),
    async ({ page }) => {
      const plugin = await openPlugin(page, 'sidebar', 'wsjf', {
        entityType: 'feature',
        entityIds: ['20003'],
        rest: [
          { path: 'features/20003', body: feature },
          { method: 'PUT', path: 'features/20003', body: { id: 20003 } },
        ],
      });
      const panel = plugin.frame;
      await expect(panel.locator('.score .value')).toHaveText('4');
      await expect(panel.locator('dd.total')).toHaveText('16');
      await beat(page);

      plugin.reply({ path: 'features/20003', body: { ...feature, job_size: 2, wsjf_score: 8 } });
      await panel.getByLabel('Job size').fill('2');
      await beat(page, 500);
      await panel.getByRole('button', { name: 'Update job size' }).click();

      await expect(panel.getByRole('status')).toHaveText('Job size saved as 2.');
      await expect(panel.locator('.score .value')).toHaveText('8');
      const put = plugin.requests.find((r) => r.method === 'PUT');
      expect(put?.body).toEqual({ job_size: 2 });
      expect(put?.headers['xsrf-header']).toBe('harness-xsrf-token');
      expect((await plugin.event('octane_refresh_entity')).data).toEqual({
        entity_type: 'feature',
        entity_ids: ['20003'],
      });
      await beat(page, 1500);
    },
  );

  test(
    'refuses a job size out of range without saving',
    covers('us#22018', 'us#19007'),
    async ({ page }) => {
      const plugin = await openPlugin(page, 'sidebar', 'wsjf', {
        entityType: 'feature',
        entityIds: ['20003'],
        rest: [{ path: 'features/20003', body: feature }],
      });
      await plugin.frame.getByLabel('Job size').fill('500');
      await plugin.frame.getByRole('button', { name: 'Update job size' }).click();
      await expect(plugin.frame.getByRole('alert')).toHaveText(
        'Job size must be between 1 and 100.',
      );
      expect(plugin.requests.filter((r) => r.method === 'PUT')).toHaveLength(0);
    },
  );
});
