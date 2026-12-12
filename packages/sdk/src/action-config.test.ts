import { beforeEach, describe, expect, it } from 'vitest';
import { validateGridTab } from './action-config.ts';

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
