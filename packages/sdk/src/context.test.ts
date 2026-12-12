import { beforeEach, describe, expect, it } from 'vitest';
import { type ContextSource, MAX_ENTITY_IDS, onContextChange, parseContext } from './context.ts';

const base = 'https://sdp.example.com/bundles/hello/index.html';

describe('URL token context', () => {
  beforeEach(async ({ annotate }) => {
    await annotate('us#21010', 'work_item');
  });

  it('reads every documented token from the query string and the hash', () => {
    const context = parseContext(
      `${base}?shared_space=1001&workspace=2002&user_login=jdoe&user_email=jdoe%40example.com` +
        '&octane_url=https%3A%2F%2Fsdp.example.com%2F&xsrf_token=abc%2B123&panel_id=p-7&dialog_id=d-9' +
        '#entity_ids=11,12,13&entity_type=work_item&query=%22phase%20EQ%20%7Bid%3D1%7D%22&all_selected=false',
    );
    expect(context).toMatchObject({
      sharedSpace: '1001',
      workspace: '2002',
      entityIds: ['11', '12', '13'],
      entityType: 'work_item',
      query: '"phase EQ {id=1}"',
      allSelected: false,
      selectionCapped: false,
      octaneUrl: 'https://sdp.example.com',
      xsrfToken: 'abc+123',
      userLogin: 'jdoe',
      userEmail: 'jdoe@example.com',
      panelId: 'p-7',
      dialogId: 'd-9',
    });
  });

  it('lets hash values override query values', () => {
    expect(parseContext(`${base}?entity_ids=1#entity_ids=2`).entityIds).toEqual(['2']);
  });

  it('returns an empty selection when no entities are sent', () => {
    for (const url of [`${base}#entity_ids=`, `${base}#entity_type=defect`, base]) {
      const context = parseContext(url);
      expect(context.entityIds).toEqual([]);
      expect(context.selectionCapped).toBe(false);
    }
  });

  it('treats tokens SDP left unreplaced as missing', () => {
    const context = parseContext(`${base}?workspace={workspace}#entity_ids={entity_ids}`);
    expect(context.workspace).toBeUndefined();
    expect(context.entityIds).toEqual([]);
  });

  it('ignores blank IDs and spaces in the selection', () => {
    expect(parseContext(`${base}#entity_ids=4,%205,,6,`).entityIds).toEqual(['4', '5', '6']);
  });

  it('flags a selection capped at 500 items', () => {
    const ids = Array.from({ length: MAX_ENTITY_IDS }, (_, i) => String(i + 1)).join(',');
    const context = parseContext(`${base}#entity_ids=${ids}`);
    expect(context.entityIds).toHaveLength(500);
    expect(context.selectionCapped).toBe(true);
  });

  it('flags a capped selection when all items are selected', () => {
    const context = parseContext(`${base}#entity_ids=1,2&all_selected=true`);
    expect(context.allSelected).toBe(true);
    expect(context.selectionCapped).toBe(true);
  });

  it('notifies on hash changes until stopped', () => {
    const target = new EventTarget();
    const source: ContextSource = {
      location: { href: `${base}#entity_ids=1` },
      addEventListener: (type, listener) => target.addEventListener(type, listener),
      removeEventListener: (type, listener) => target.removeEventListener(type, listener),
    };
    const seen: string[][] = [];
    const stop = onContextChange((context) => seen.push([...context.entityIds]), source);

    (source.location as { href: string }).href = `${base}#entity_ids=2,3`;
    target.dispatchEvent(new Event('hashchange'));
    stop();
    target.dispatchEvent(new Event('hashchange'));

    expect(seen).toEqual([['2', '3']]);
  });
});
