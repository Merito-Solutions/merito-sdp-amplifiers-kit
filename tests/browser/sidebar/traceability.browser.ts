import { beat, covers, expect, openPlugin, test } from '../support/harness.ts';

test.describe('Traceability', () => {
  test(
    'shows the chain from tests to runs to defects, with gaps flagged',
    covers('us#22018'),
    async ({ page }) => {
      const plugin = await openPlugin(page, 'sidebar', 'traceability', {
        entityType: 'story',
        entityIds: ['1001'],
        rest: [
          {
            path: 'tests',
            body: {
              data: [
                { id: 501, name: 'Pay with a saved card', subtype: 'test_automated' },
                { id: 502, name: 'Saved card expired', subtype: 'test_manual' },
              ],
              total_count: 2,
            },
          },
          { path: 'stories/1001', body: { id: 1001, defects: { data: [] } } },
          {
            path: 'runs',
            body: {
              data: [
                {
                  id: 9001,
                  status: { id: 1, name: 'Failed' },
                  started: '2026-12-14T10:00:00Z',
                  test: { id: 501 },
                },
              ],
              total_count: 1,
            },
          },
          {
            path: 'defects',
            body: {
              data: [
                {
                  id: 7001,
                  name: 'Saved card rejected at checkout',
                  phase: { id: 1, name: 'Opened' },
                  severity: { id: 2, name: 'High' },
                  test: { id: 501 },
                  run: { id: 9001 },
                },
              ],
            },
          },
        ],
      });
      const panel = plugin.frame;
      await expect(panel.getByText('Pay with a saved card')).toBeVisible();
      await expect(panel.getByText('Saved card rejected at checkout')).toHaveCount(2); // in the gaps and in the chain
      await expect(panel.getByText('Failed').first()).toBeVisible();
      await beat(page, 2500);
      expect(plugin.requests.map((r) => r.path)).toEqual(
        expect.arrayContaining(['tests', 'runs', 'defects']),
      );
    },
  );

  test('flags a story no test covers', covers('us#22018'), async ({ page }) => {
    const plugin = await openPlugin(page, 'sidebar', 'traceability', {
      entityType: 'story',
      entityIds: ['1002'],
      rest: [
        { path: 'tests', body: { data: [], total_count: 0 } },
        { path: 'stories/1002', body: { id: 1002, defects: { data: [] } } },
      ],
    });
    await expect(plugin.frame.getByText('No tests cover story 1002')).toBeVisible();
    await beat(page, 1500);
  });
});

test.describe('Traceability on a defect', () => {
  test(
    'says the panel is for user stories instead of showing an error',
    covers('defect#19026'),
    async ({ page }) => {
      const plugin = await openPlugin(page, 'sidebar', 'traceability', {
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
        plugin.frame.getByText('Traceability traces user stories. Item 2002 is a defect.'),
      ).toBeVisible();
      await expect(plugin.frame.getByRole('alert')).toHaveCount(0);
      await beat(page, 1500);
    },
  );
});
