/**
 * Checks plugin configurations (SDP's action-configuration.json) against the rules in the Core SDP
 * 26.4 help and the rules SDP's External action editor enforced in tenant testing, so mistakes show up
 * in tests and before bundling instead of after upload. Each validator returns a list of problems; an
 * empty list means the configuration follows the known rules (us#23004).
 */

import type { ExtensionKind } from './extension-kinds.ts';
import { isSdpIcon } from './icons.ts';

type Json = Record<string, unknown>;

const isObject = (value: unknown): value is Json =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

const isNonEmptyString = (value: unknown): value is string =>
  typeof value === 'string' && value.trim() !== '';

/** A string, or a non-empty array of strings, as entity_type may be. */
const isTypeList = (value: unknown): boolean =>
  isNonEmptyString(value) ||
  (Array.isArray(value) && value.length > 0 && value.every(isNonEmptyString));

const VIEWS = ['list', 'details'];

const isWorkspaceList = (value: unknown): boolean =>
  Array.isArray(value) && value.length > 0 && value.every((id) => Number.isInteger(id) && id > 0);

/**
 * Rules every plugin shares, whatever its type. SDP's editor validates its whole list of plugins
 * against a schema on every save, so one plugin that breaks these blocks uploads for everyone
 * (defect#22014): entity_type and views must be arrays.
 */
function commonProblems(
  config: Json,
  problems: string[],
  options: { emptyViews?: boolean } = {},
): string[] {
  if (!isNonEmptyString(config.name)) problems.push('name is required');
  if (!isNonEmptyString(config.title)) problems.push('title is required');
  const entityType = config.entity_type;
  if (
    !Array.isArray(entityType) ||
    entityType.length === 0 ||
    !entityType.every(isNonEmptyString)
  ) {
    problems.push(
      'entity_type must be an array of at least one entity type; the editor rejects every plugin otherwise (defect#22014)',
    );
  }
  const views = config.views;
  if (!Array.isArray(views)) {
    problems.push(
      'views must be an array; the editor rejects every plugin otherwise (defect#22014)',
    );
  } else if (views.length === 0 && !options.emptyViews) {
    problems.push('views must list at least one of: list, details');
  } else {
    for (const view of views) {
      if (!VIEWS.includes(view as string)) problems.push(`views: unknown view "${String(view)}"`);
    }
  }
  if (config.icon !== undefined && !(typeof config.icon === 'string' && isSdpIcon(config.icon))) {
    problems.push(`icon "${String(config.icon)}" is not in SDP's icon set`);
  }
  if (config.tooltip !== undefined && typeof config.tooltip !== 'string') {
    problems.push('tooltip must be text');
  }
  if (config.workspaces !== undefined && config.exclude_workspaces !== undefined) {
    problems.push('use workspaces or exclude_workspaces, not both');
  }
  for (const key of ['workspaces', 'exclude_workspaces']) {
    if (config[key] !== undefined && !isWorkspaceList(config[key])) {
      problems.push(`${key} must be a list of workspace IDs`);
    }
  }
  return problems;
}

/** The plugin types that SDP refuses to upload without an icon (defect#19016). */
export const ICON_REQUIRED: readonly ExtensionKind[] = [
  'sidebar',
  'toolbar-button',
  'scripted-widget',
];

function requireIcon(config: Json, problems: string[]): void {
  if (config.icon === undefined)
    problems.push('icon is required: SDP refuses the upload without one (defect#19016)');
}

/** A url must load a page from the plugin's own bundle. */
function pageUrlProblems(config: Json, problems: string[]): void {
  const path = bundleFile(config.url);
  if (path === undefined) {
    problems.push('url must load a page from the bundle: "{bundle_url}/<folder>/index.html?..."');
  } else if (!/\.html?([?#].*)?$/i.test(path)) {
    problems.push('url must point to an .html page in the bundle');
  }
}

/** Checks a sidebar plugin (mode.name "side_panel"). */
export function validateSidebar(config: unknown): string[] {
  if (!isObject(config)) return ['the configuration must be a JSON object'];
  const problems = commonProblems(config, []);
  requireIcon(config, problems);
  pageUrlProblems(config, problems);
  if (config.single_entity !== undefined && typeof config.single_entity !== 'boolean') {
    problems.push('single_entity must be true or false');
  }
  const mode = config.mode;
  if (!isObject(mode) || mode.name !== 'side_panel') {
    problems.push('mode.name must be "side_panel"');
    return problems;
  }
  const modules = mode.modules;
  if (
    modules !== undefined &&
    !(Array.isArray(modules) && modules.length > 0 && modules.every(isNonEmptyString))
  ) {
    problems.push('mode.modules must list the modules the panel appears in');
  }
  return problems;
}

/** The dialog sizes a toolbar button can open. */
export const TOOLBAR_DIALOG_SIZES = ['small', 'medium', 'large'];

/** Checks a toolbar button (no mode; it opens its url in a dialog). */
export function validateToolbarButton(config: unknown): string[] {
  if (!isObject(config)) return ['the configuration must be a JSON object'];
  const problems = commonProblems(config, []);
  requireIcon(config, problems);
  pageUrlProblems(config, problems);
  if (config.mode !== undefined) problems.push('toolbar buttons take no mode');
  if (config.single_entity !== undefined && typeof config.single_entity !== 'boolean') {
    problems.push('single_entity must be true or false');
  }
  if (config.events !== undefined && typeof config.events !== 'boolean') {
    problems.push('events must be true or false');
  }
  if (config.dialog !== undefined && !TOOLBAR_DIALOG_SIZES.includes(config.dialog as string)) {
    problems.push(`dialog must be one of: ${TOOLBAR_DIALOG_SIZES.join(', ')}`);
  }
  return problems;
}

/**
 * Checks a scripted widget (mode.name "widget"). The first widget uploaded without entity_type and
 * views and blocked the editor, then broke dashboards (defect#22014, epic #22015). The values the
 * editor accepts for a widget are still to be confirmed in the tenant, so views may be empty here.
 */
export function validateScriptedWidget(config: unknown): string[] {
  if (!isObject(config)) return ['the configuration must be a JSON object'];
  const problems = commonProblems(config, [], { emptyViews: true });
  requireIcon(config, problems);
  pageUrlProblems(config, problems);
  const mode = config.mode;
  if (!isObject(mode) || mode.name !== 'widget') {
    problems.push('mode.name must be "widget"');
    return problems;
  }
  const pages = mode.configuration_pages;
  if (
    pages !== undefined &&
    !(
      Array.isArray(pages) &&
      pages.every((page) => isObject(page) && isNonEmptyString(page.title) && bundleFile(page.url))
    )
  ) {
    problems.push(
      'mode.configuration_pages must be a list of { title, url } with urls in the bundle',
    );
  }
  return problems;
}

/** The modules a list-view grid tab can appear in. The help says these are case-sensitive. */
export const GRID_TAB_MODULES = ['quality', 'backlog', 'requirements', 'model_based_testing'];

/** The context tokens grid tab filters and default values can use. */
export const GRID_TAB_CONTEXT_TOKENS = [
  'context_entity',
  'context_release',
  'context_sprint',
  'context_milestone',
  'context_team',
  'context_program',
];

/** Flags context_ tokens that aren't documented, such as a misspelled context_relese. */
function tokenProblems(key: string, value: unknown, problems: string[]): void {
  if (value === undefined) return;
  if (!isObject(value)) {
    problems.push(`mode.${key} must be an object of field names to values`);
    return;
  }
  for (const [field, entry] of Object.entries(value)) {
    const id = isObject(entry) ? entry.id : undefined;
    if (
      typeof id === 'string' &&
      id.startsWith('context_') &&
      !GRID_TAB_CONTEXT_TOKENS.includes(id)
    ) {
      problems.push(`mode.${key}.${field}: unknown context token "${id}"`);
    }
  }
}

/** Checks a custom grid tab (mode.name "entity_list"). */
export function validateGridTab(config: unknown): string[] {
  if (!isObject(config)) return ['the configuration must be a JSON object'];
  const problems = commonProblems(config, []);
  const views = Array.isArray(config.views) ? config.views : [];
  if (config.url !== undefined) problems.push('grid tabs need no url: SDP draws the grid itself');

  const mode = config.mode;
  if (!isObject(mode) || mode.name !== 'entity_list') {
    problems.push('mode.name must be "entity_list"');
    return problems;
  }
  if (!isTypeList(mode.entity_type))
    problems.push('mode.entity_type must name the grid entity type(s)');
  if (mode.display !== undefined && mode.display !== 'grid') {
    problems.push('mode.display must be "grid", the only documented display');
  }
  if (views.includes('list')) {
    const modules = mode.modules;
    if (!Array.isArray(modules) || modules.length === 0) {
      problems.push('list views need mode.modules');
    } else {
      for (const module of modules) {
        if (!GRID_TAB_MODULES.includes(module as string)) {
          problems.push(`mode.modules: unknown module "${String(module)}"`);
        }
      }
    }
  }
  if (mode.query !== undefined && typeof mode.query !== 'string') {
    problems.push('mode.query must be a REST query string');
  }
  tokenProblems('filter_by_context', mode.filter_by_context, problems);
  tokenProblems('default_values', mode.default_values, problems);
  if (
    mode.tab_index !== undefined &&
    !(Number.isInteger(mode.tab_index) && (mode.tab_index as number) >= 1)
  ) {
    problems.push('mode.tab_index must be a whole number from 1');
  }
  return problems;
}

/** The longest inline prompt the help allows for an Aviator chip. */
export const AVIATOR_PROMPT_MAX_LENGTH = 1500;

/**
 * The path of a file inside the bundle, from a url such as "{bundle_url}/prompts/review.txt", or
 * undefined if the url doesn't point into the bundle.
 */
export function bundleFile(url: unknown): string | undefined {
  if (typeof url !== 'string' || !url.startsWith('{bundle_url}/')) return undefined;
  const path = url.slice('{bundle_url}/'.length);
  return path === '' ? undefined : path;
}

/** Checks a custom Aviator chip (mode.name "aviator_chat"). */
export function validateAviatorChip(config: unknown): string[] {
  if (!isObject(config)) return ['the configuration must be a JSON object'];
  const problems = commonProblems(config, []);
  if (config.single_entity !== undefined && typeof config.single_entity !== 'boolean') {
    problems.push('single_entity must be true or false');
  }

  const mode = config.mode;
  if (!isObject(mode) || mode.name !== 'aviator_chat') {
    problems.push('mode.name must be "aviator_chat"');
    return problems;
  }
  const prompt = mode.prompt;
  const url = config.url;
  if (prompt !== undefined && url !== undefined) {
    problems.push('use mode.prompt or url for the prompt, not both');
  } else if (prompt === undefined && url === undefined) {
    problems.push('give the prompt in mode.prompt or in a .txt file named by url');
  }
  if (prompt !== undefined) {
    if (!isNonEmptyString(prompt)) {
      problems.push('mode.prompt must be text');
    } else if (prompt.length > AVIATOR_PROMPT_MAX_LENGTH) {
      problems.push(
        `mode.prompt is ${prompt.length} characters; the limit is ${AVIATOR_PROMPT_MAX_LENGTH}`,
      );
    }
  }
  if (url !== undefined && !(typeof url === 'string' && /\.txt([?#].*)?$/i.test(url))) {
    problems.push('url must point to a .txt file with the prompt');
  }
  return problems;
}

/** The top-level keys SDP keeps for each plugin type. It drops any other key when the list is saved. */
const SHARED_KEYS = [
  'name',
  'title',
  'tooltip',
  'icon',
  'entity_type',
  'views',
  'url',
  'mode',
  'workspaces',
  'exclude_workspaces',
];
export const ALLOWED_KEYS: Readonly<Record<ExtensionKind, readonly string[]>> = {
  sidebar: [...SHARED_KEYS, 'single_entity'],
  'toolbar-button': [...SHARED_KEYS, 'single_entity', 'events', 'dialog'],
  'grid-tab': SHARED_KEYS,
  'aviator-chip': [...SHARED_KEYS, 'single_entity'],
  'scripted-widget': SHARED_KEYS,
};

const VALIDATORS: Readonly<Record<ExtensionKind, (config: unknown) => string[]>> = {
  sidebar: validateSidebar,
  'toolbar-button': validateToolbarButton,
  'grid-tab': validateGridTab,
  'aviator-chip': validateAviatorChip,
  'scripted-widget': validateScriptedWidget,
};

/**
 * Checks a plugin configuration with its type's validator, plus the rules for every plugin in the kit:
 * only keys SDP keeps, and a name of the form merito-<type>-<folder> (defect#22013). Give the
 * expected name to check it exactly; otherwise only the merito-<type>- prefix is checked.
 */
export function validatePlugin(
  kind: ExtensionKind,
  config: unknown,
  options: { expectedName?: string } = {},
): string[] {
  const problems = VALIDATORS[kind](config);
  if (!isObject(config)) return problems;
  for (const key of Object.keys(config)) {
    if (!ALLOWED_KEYS[kind].includes(key)) {
      problems.push(`"${key}" is not a ${kind} setting; SDP drops unknown keys on save`);
    }
  }
  const name = config.name;
  if (isNonEmptyString(name)) {
    if (options.expectedName !== undefined && name !== options.expectedName) {
      problems.push(`name must be "${options.expectedName}" (defect#22013)`);
    } else if (!name.startsWith(`merito-${kind}-`)) {
      problems.push(`name must start with "merito-${kind}-" (defect#22013)`);
    }
  }
  return problems;
}
