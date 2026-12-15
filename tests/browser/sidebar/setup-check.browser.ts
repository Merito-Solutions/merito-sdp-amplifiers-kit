import { beat, covers, expect, openPlugin, test } from '../support/harness.ts';

test.describe('Setup Check', () => {
  test('reads and saves a work item with the XSRF header', covers('us#22018'), async ({ page }) => {
    const plugin = await openPlugin(page, 'sidebar', 'setup-check', {
      entityType: 'story',
      entityIds: ['1001'],
      rest: [
        { path: 'work_items/1001', body: { id: 1001, name: 'Customer can pay with a saved card' } },
        { method: 'PUT', path: 'work_items/1001', body: { id: 1001 } },
      ],
    });
    const panel = plugin.frame;
    await panel.getByRole('button', { name: 'Read the work item' }).click();
    await expect(panel.getByText('Customer can pay with a saved card').first()).toBeVisible();
    await beat(page);
    await panel.getByRole('button', { name: 'Save with XSRF' }).click();
    await expect.poll(() => plugin.requests.filter((r) => r.method === 'PUT').length).toBe(1);
    expect(plugin.requests.find((r) => r.method === 'PUT')?.headers['xsrf-header']).toBe(
      'harness-xsrf-token',
    );
    await beat(page, 1500);
  });
});
