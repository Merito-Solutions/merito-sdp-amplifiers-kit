import { createBridge, parseContext } from '@merito-sdp-amplifiers/sdk';
import { createMockSdp } from '@merito-sdp-amplifiers/sdk/testing';
import { beforeEach, describe, expect, it } from 'vitest';
import { render, startApp } from './app.ts';

describe('Context Inspector', () => {
  beforeEach(async ({ annotate }) => {
    await annotate('us#21011', 'work_item');
  });

  it('renders the context tokens SDP passes in', () => {
    const sdp = createMockSdp({ entityIds: ['1001'], entityType: 'work_item' });
    const html = render(sdp.context);
    expect(html).toContain('<dt>Workspace</dt><dd>1002</dd>');
    expect(html).toContain('<dt>Selected</dt><dd>1001</dd>');
    expect(html).toContain('<dt>SDP URL</dt><dd>https://sdp.example.com</dd>');
  });

  it('shows when nothing is selected and escapes values', () => {
    const sdp = createMockSdp({ userLogin: '<b>x</b>' });
    const html = render(sdp.context);
    expect(html).toContain('<dt>Selected</dt><dd>None</dd>');
    expect(html).toContain('&#60;b&#62;x&#60;/b&#62;');
  });

  it('marks tokens missing from the action URL', () => {
    const html = render(parseContext('https://sdp.example.com/bundles/x/index.html'));
    expect(html).toContain('<dt>Workspace</dt><dd>Not provided</dd>');
  });

  it('follows selection changes without reloading', () => {
    const sdp = createMockSdp({ entityIds: ['1'] });
    const root = { innerHTML: '' };
    const stop = startApp({ root, window: sdp.window, bridge: createBridge(sdp.context, sdp) });
    expect(root.innerHTML).toContain('<dd>1</dd>');
    sdp.select(['2', '3']);
    expect(root.innerHTML).toContain('<dd>2, 3</dd>');
    stop();
  });

  it('reports start-up errors to SDP', () => {
    const sdp = createMockSdp();
    const window = { ...sdp.window, location: { href: 'not a url' } };
    expect(() =>
      startApp({ root: { innerHTML: '' }, window, bridge: createBridge(sdp.context, sdp) }),
    ).toThrow();
    expect(sdp.messagesNamed('octane_report_error')).toHaveLength(1);
  });
});
