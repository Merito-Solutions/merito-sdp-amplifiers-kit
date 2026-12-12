/**
 * Checks external action configurations (action-configuration.json) against the rules in the Core SDP
 * 26.4 help, so mistakes show up in tests instead of after upload. Each validator returns a list of
 * problems; an empty list means the configuration follows the documented rules.
 */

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

/** Rules every external action shares: name, title, views and workspace scoping. */
function commonProblems(config: Json, problems: string[]): string[] {
  if (!isNonEmptyString(config.name)) problems.push('name is required');
  if (!isNonEmptyString(config.title)) problems.push('title is required');
  const views = config.views;
  if (!Array.isArray(views) || views.length === 0) {
    problems.push('views must list at least one of: list, details');
  } else {
    for (const view of views) {
      if (!VIEWS.includes(view as string)) problems.push(`views: unknown view "${String(view)}"`);
    }
  }
  if (config.workspaces !== undefined && config.exclude_workspaces !== undefined) {
    problems.push('use workspaces or exclude_workspaces, not both');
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
  if (views.includes('details') && !isTypeList(config.entity_type)) {
    problems.push('details views need entity_type for the entity that shows the tab');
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
