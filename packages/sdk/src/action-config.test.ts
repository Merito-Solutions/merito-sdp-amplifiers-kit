import { beforeEach, describe, expect, it } from 'vitest';
import {
  AVIATOR_PROMPT_MAX_LENGTH,
  bundleFile,
  validateAviatorChip,
  validateGridTab,
} from './action-config.ts';

/** A list-view grid tab like the help's backlog example. */
const listTab = () => ({
  name: 'backlog-security-defects-tab',
  title: 'Security defects',
  views: ['list'],
  mode: {
    name: 'entity_list',
    modules: ['backlog'],
    entity_type: ['defect'],
    display: 'grid',
    filter_by_context: {
      parent: { id: 'context_entity' },
      detected_in_release: { id: 'context_release' },
    },
    query: "severity={id='list_node.severity.high'}",
    default_values: { severity: { id: 'list_node.severity.high' } },
    tab_index: 2,
  },
});

/** A details-view grid tab like the help's feature example. */
const detailsTab = () => ({
  name: 'feature-defects-tab',
  title: 'Defects',
  views: ['details'],
  entity_type: ['feature'],
  mode: {
    name: 'entity_list',
    entity_type: 'defect',
    filter_by_context: { parent: { id: 'context_entity' } },
  },
});

describe('grid tab validator', () => {
  beforeEach(async ({ annotate }) => {
    await annotate('us#19013', 'work_item');
  });

  it('accepts configurations shaped like the help examples', () => {
    expect(validateGridTab(listTab())).toEqual([]);
    expect(validateGridTab(detailsTab())).toEqual([]);
  });

  it('rejects values that are not objects', () => {
    expect(validateGridTab([])).toEqual(['the configuration must be a JSON object']);
    expect(validateGridTab(null)).toEqual(['the configuration must be a JSON object']);
  });

  it('requires name, title and known views', () => {
    expect(validateGridTab({ ...listTab(), name: ' ', title: undefined, views: [] })).toEqual([
      'name is required',
      'title is required',
      'views must list at least one of: list, details',
    ]);
    expect(validateGridTab({ ...listTab(), views: 'list' })).toEqual([
      'views must list at least one of: list, details',
    ]);
    expect(validateGridTab({ ...listTab(), views: ['list', 'grid'] })).toEqual([
      'views: unknown view "grid"',
    ]);
  });

  it('rejects a url and both workspace scopes', () => {
    expect(
      validateGridTab({ ...listTab(), url: 'https://x', workspaces: [1], exclude_workspaces: [2] }),
    ).toEqual([
      'use workspaces or exclude_workspaces, not both',
      'grid tabs need no url: SDP draws the grid itself',
    ]);
  });

  it('requires mode.name entity_list', () => {
    expect(validateGridTab({ ...listTab(), mode: { name: 'side_panel' } })).toEqual([
      'mode.name must be "entity_list"',
    ]);
    expect(validateGridTab({ ...listTab(), mode: undefined })).toEqual([
      'mode.name must be "entity_list"',
    ]);
  });

  it('checks the grid type, display, modules and query', () => {
    const tab = listTab();
    const mode = { ...tab.mode, entity_type: [], display: 'chart', modules: ['Backlog'], query: 5 };
    expect(validateGridTab({ ...tab, mode })).toEqual([
      'mode.entity_type must name the grid entity type(s)',
      'mode.display must be "grid", the only documented display',
      'mode.modules: unknown module "Backlog"',
      'mode.query must be a REST query string',
    ]);
    const { modules: _, ...noModules } = tab.mode;
    expect(validateGridTab({ ...tab, mode: noModules })).toEqual(['list views need mode.modules']);
  });

  it('requires entity_type for details views', () => {
    const { entity_type: _, ...tab } = detailsTab();
    expect(validateGridTab(tab)).toEqual([
      'details views need entity_type for the entity that shows the tab',
    ]);
  });

  it('flags unknown context tokens but allows literals and list values', () => {
    const tab = listTab();
    const mode = {
      ...tab.mode,
      filter_by_context: {
        release: { id: 'context_relese' },
        owner: 'literal',
        team: { id: 'any' },
      },
      default_values: { sprint: { id: 'context_sprnt' }, name: 'New' },
    };
    expect(validateGridTab({ ...tab, mode })).toEqual([
      'mode.filter_by_context.release: unknown context token "context_relese"',
      'mode.default_values.sprint: unknown context token "context_sprnt"',
    ]);
    expect(validateGridTab({ ...tab, mode: { ...tab.mode, default_values: ['x'] } })).toEqual([
      'mode.default_values must be an object of field names to values',
    ]);
  });

  it('requires tab_index to be a whole number from 1', () => {
    for (const tabIndex of [0, 1.5, '2']) {
      const tab = listTab();
      expect(validateGridTab({ ...tab, mode: { ...tab.mode, tab_index: tabIndex } })).toEqual([
        'mode.tab_index must be a whole number from 1',
      ]);
    }
  });
});

/** An Aviator chip like the help's example, with its prompt in a bundled .txt file. */
const chip = () => ({
  name: 'specification-completions',
  title: 'Complete the specification',
  entity_type: ['story'],
  views: ['details'],
  tooltip: 'Suggest missing acceptance criteria',
  single_entity: true,
  url: '{bundle_url}/prompts/specification-completions.txt',
  mode: { name: 'aviator_chat' },
});

describe('Aviator chip validator', () => {
  beforeEach(async ({ annotate }) => {
    await annotate('us#20011', 'work_item');
  });

  it('accepts a chip with a prompt file or an inline prompt', () => {
    expect(validateAviatorChip(chip())).toEqual([]);
    const { url: _, ...inline } = chip();
    expect(
      validateAviatorChip({ ...inline, mode: { name: 'aviator_chat', prompt: 'Summarize.' } }),
    ).toEqual([]);
  });

  it('rejects values that are not objects and checks the shared rules', () => {
    expect(validateAviatorChip('x')).toEqual(['the configuration must be a JSON object']);
    expect(
      validateAviatorChip({ ...chip(), title: '', workspaces: [1], exclude_workspaces: [2] }),
    ).toEqual(['title is required', 'use workspaces or exclude_workspaces, not both']);
  });

  it('checks entity_type, single_entity and tooltip', () => {
    expect(
      validateAviatorChip({ ...chip(), entity_type: undefined, single_entity: 'yes', tooltip: 3 }),
    ).toEqual([
      'entity_type must name the entity type(s)',
      'single_entity must be true or false',
      'tooltip must be text',
    ]);
  });

  it('requires mode.name aviator_chat', () => {
    expect(validateAviatorChip({ ...chip(), mode: { name: 'widget' } })).toEqual([
      'mode.name must be "aviator_chat"',
    ]);
  });

  it('requires exactly one of mode.prompt and url', () => {
    expect(
      validateAviatorChip({ ...chip(), mode: { name: 'aviator_chat', prompt: 'Summarize.' } }),
    ).toEqual(['use mode.prompt or url for the prompt, not both']);
    const { url: _, ...neither } = chip();
    expect(validateAviatorChip(neither)).toEqual([
      'give the prompt in mode.prompt or in a .txt file named by url',
    ]);
  });

  it('limits inline prompts to the documented length', () => {
    const { url: _, ...inline } = chip();
    const atLimit = 'x'.repeat(AVIATOR_PROMPT_MAX_LENGTH);
    expect(
      validateAviatorChip({ ...inline, mode: { name: 'aviator_chat', prompt: atLimit } }),
    ).toEqual([]);
    expect(
      validateAviatorChip({ ...inline, mode: { name: 'aviator_chat', prompt: `${atLimit}x` } }),
    ).toEqual(['mode.prompt is 1501 characters; the limit is 1500']);
    expect(validateAviatorChip({ ...inline, mode: { name: 'aviator_chat', prompt: ' ' } })).toEqual(
      ['mode.prompt must be text'],
    );
  });

  it('requires the url to name a .txt file', () => {
    expect(validateAviatorChip({ ...chip(), url: '{bundle_url}/prompt.TXT?v=2' })).toEqual([]);
    for (const url of ['{bundle_url}/prompt.html', 7]) {
      expect(validateAviatorChip({ ...chip(), url })).toEqual([
        'url must point to a .txt file with the prompt',
      ]);
    }
  });

  it('finds the bundle file a url points to', () => {
    expect(bundleFile('{bundle_url}/prompts/a.txt')).toBe('prompts/a.txt');
    expect(bundleFile('{bundle_url}/')).toBeUndefined();
    expect(bundleFile('https://example.com/a.txt')).toBeUndefined();
    expect(bundleFile(undefined)).toBeUndefined();
  });
});
