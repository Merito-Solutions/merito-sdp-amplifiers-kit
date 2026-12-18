import { beforeEach, describe, expect, it } from 'vitest';
import {
  AVIATOR_PROMPT_MAX_LENGTH,
  bundleFile,
  validateAviatorChip,
  validateGridTab,
  validatePlugin,
  validateScriptedWidget,
  validateSidebar,
  validateToolbarButton,
} from './action-config.ts';

const ENTITY_TYPE_PROBLEM =
  'entity_type must be an array of at least one entity type; the editor rejects every plugin otherwise (defect#22014)';

/**
 * A list-view grid tab like the help's backlog example. The help leaves out the top-level entity_type,
 * but the editor rejects any plugin without one (defect#22014), so it is added here.
 */
const listTab = () => ({
  name: 'backlog-security-defects-tab',
  title: 'Security defects',
  entity_type: ['defect'],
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
      'views must be an array; the editor rejects every plugin otherwise (defect#22014)',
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

  it('requires a top-level entity_type array, as the editor does', () => {
    const { entity_type: _, ...tab } = detailsTab();
    expect(validateGridTab(tab)).toEqual([ENTITY_TYPE_PROBLEM]);
    expect(validateGridTab({ ...listTab(), entity_type: 'defect' })).toEqual([ENTITY_TYPE_PROBLEM]);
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
    ).toEqual([ENTITY_TYPE_PROBLEM, 'tooltip must be text', 'single_entity must be true or false']);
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

const PAGE = '{bundle_url}/thing/index.html?shared_space={shared_space}#entity_ids={entity_ids}';

/** A sidebar plugin like the kit's template. */
const sidebar = () => ({
  name: 'merito-sidebar-thing',
  title: 'Thing',
  entity_type: ['story'],
  views: ['details'],
  icon: 'info',
  url: PAGE,
  mode: { name: 'side_panel', modules: ['backlog'] },
});

/** A toolbar button like the kit's template. */
const button = () => ({
  name: 'merito-toolbar-button-thing',
  title: 'Thing',
  entity_type: ['story'],
  views: ['list', 'details'],
  icon: 'select-all',
  single_entity: false,
  events: true,
  dialog: 'medium',
  url: PAGE,
});

/** A scripted widget with the arrays the editor needs (defect#22014). */
const widget = () => ({
  name: 'merito-scripted-widget-thing',
  title: 'Thing',
  entity_type: ['work_item'],
  views: [],
  icon: 'charts-gallery',
  url: '{bundle_url}/thing/index.html',
  mode: {
    name: 'widget',
    configuration_pages: [{ title: 'Data', url: '{bundle_url}/thing/configure.html' }],
  },
});

describe('sidebar validator', () => {
  beforeEach(async ({ annotate }) => {
    await annotate('us#23004', 'work_item');
  });

  it('accepts a sidebar shaped like the template', () => {
    expect(validateSidebar(sidebar())).toEqual([]);
  });

  it('needs an SDP icon, a page in the bundle and the side_panel mode', () => {
    expect(
      validateSidebar({ ...sidebar(), icon: undefined, url: 'https://example.test/x', mode: {} }),
    ).toEqual([
      'icon is required: SDP refuses the upload without one (defect#19016)',
      'url must load a page from the bundle: "{bundle_url}/<folder>/index.html?..."',
      'mode.name must be "side_panel"',
    ]);
    expect(validateSidebar({ ...sidebar(), icon: 'sparkles' })).toEqual([
      'icon "sparkles" is not in SDP\'s icon set',
    ]);
    expect(validateSidebar({ ...sidebar(), mode: { name: 'side_panel', modules: [] } })).toEqual([
      'mode.modules must list the modules the panel appears in',
    ]);
  });

  it('checks workspace lists', () => {
    expect(validateSidebar({ ...sidebar(), workspaces: [1001] })).toEqual([]);
    expect(validateSidebar({ ...sidebar(), workspaces: ['1001'] })).toEqual([
      'workspaces must be a list of workspace IDs',
    ]);
  });
});

describe('toolbar button validator', () => {
  beforeEach(async ({ annotate }) => {
    await annotate('us#23004', 'work_item');
  });

  it('accepts a button shaped like the template', () => {
    expect(validateToolbarButton(button())).toEqual([]);
  });

  it('checks the icon, page, dialog and flags', () => {
    expect(
      validateToolbarButton({
        ...button(),
        icon: undefined,
        url: '{bundle_url}/thing/prompt.txt',
        mode: { name: 'side_panel' },
        single_entity: 'no',
        events: 1,
        dialog: 'huge',
      }),
    ).toEqual([
      'icon is required: SDP refuses the upload without one (defect#19016)',
      'url must point to an .html page in the bundle',
      'toolbar buttons take no mode',
      'single_entity must be true or false',
      'events must be true or false',
      'dialog must be one of: small, medium, large',
    ]);
  });
});

describe('scripted widget validator', () => {
  beforeEach(async ({ annotate }) => {
    await annotate('us#23004', 'work_item');
  });

  it('accepts a widget with entity_type and views arrays', () => {
    expect(validateScriptedWidget(widget())).toEqual([]);
  });

  it('refuses the widget that broke the editor and dashboards (defect#22014)', () => {
    const { entity_type: _, views: __, ...parkedShape } = widget();
    expect(validateScriptedWidget(parkedShape)).toEqual([
      ENTITY_TYPE_PROBLEM,
      'views must be an array; the editor rejects every plugin otherwise (defect#22014)',
    ]);
  });

  it('checks the mode and configuration pages', () => {
    expect(
      validateScriptedWidget({
        ...widget(),
        mode: { name: 'widget', configuration_pages: [{ title: 'Data' }] },
      }),
    ).toEqual([
      'mode.configuration_pages must be a list of { title, url } with urls in the bundle',
    ]);
    expect(validateScriptedWidget({ ...widget(), mode: undefined })).toEqual([
      'mode.name must be "widget"',
    ]);
  });
});

describe('plugin validator', () => {
  beforeEach(async ({ annotate }) => {
    await annotate('us#23004', 'work_item');
  });

  it('runs the validator for the plugin type', () => {
    expect(validatePlugin('sidebar', sidebar())).toEqual([]);
    expect(validatePlugin('toolbar-button', sidebar())).toContain('toolbar buttons take no mode');
  });

  it('flags keys SDP would drop on save', () => {
    expect(validatePlugin('sidebar', { ...sidebar(), events: true, metadata: {} })).toEqual([
      '"events" is not a sidebar setting; SDP drops unknown keys on save',
      '"metadata" is not a sidebar setting; SDP drops unknown keys on save',
    ]);
  });

  it('checks the merito-<type>-<name> name (defect#22013)', () => {
    expect(validatePlugin('sidebar', { ...sidebar(), name: 'merito-thing' })).toEqual([
      'name must start with "merito-sidebar-" (defect#22013)',
    ]);
    expect(validatePlugin('sidebar', sidebar(), { expectedName: 'merito-sidebar-other' })).toEqual([
      'name must be "merito-sidebar-other" (defect#22013)',
    ]);
  });
});
