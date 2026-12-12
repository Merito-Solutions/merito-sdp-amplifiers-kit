import type { AmplifierContext } from '@merito-sdp-amplifiers/sdk';
import type { CheckResult, Checks, Story } from './checks.ts';

export interface ViewState {
  readonly context: AmplifierContext;
  readonly story?: Story;
  readonly results: readonly CheckResult[];
}

export type Action = 'read' | 'write' | 'write-without-xsrf' | 'events';

const escapeHtml = (value: string) => value.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

/** The single selected entity's ID, or undefined when none or several are selected. */
export function selectedId(context: AmplifierContext): string | undefined {
  return context.entityIds.length === 1 ? context.entityIds[0] : undefined;
}

export function render(state: ViewState): string {
  const { context, story, results } = state;
  const tokens: [string, string | undefined][] = [
    ['Shared space', context.sharedSpace],
    ['Workspace', context.workspace],
    ['Entity type', context.entityType],
    ['Selected', context.entityIds.join(', ') || 'None'],
    ['SDP URL', context.octaneUrl],
    ['XSRF token', context.xsrfToken ? 'Received' : undefined],
  ];
  const tokenList = tokens
    .map(([label, value]) => `<dt>${label}</dt><dd>${escapeHtml(value ?? 'Not provided')}</dd>`)
    .join('');

  const id = selectedId(context);
  const controls = !id
    ? '<p>Select one work item to run the REST checks.</p>'
    : !story
      ? '<button data-action="read">Read the work item</button>'
      : `<p>${escapeHtml(story.name)}</p>
<label>New name <input id="new-name" value="${escapeHtml(story.name)}" /></label>
<button data-action="write">Save with XSRF</button>
<button data-action="write-without-xsrf">Try saving without XSRF</button>
<button data-action="events">Send undocumented events</button>`;

  const resultList = results
    .map(
      (r) =>
        `<li class="${r.ok ? 'pass' : 'fail'}"><strong>${r.ok ? 'Pass' : 'Fail'}: ${escapeHtml(r.check)}</strong> ${escapeHtml(r.detail)}</li>`,
    )
    .join('');

  return `<h1>Setup Check</h1><dl>${tokenList}</dl>${controls}${resultList ? `<ul>${resultList}</ul>` : ''}`;
}

/** Runs one action and returns the new state. */
export async function runAction(
  action: Action,
  state: ViewState,
  checks: Checks,
  newName: string,
): Promise<ViewState> {
  const id = selectedId(state.context);
  if (!id) return state;
  const add = (result: CheckResult, story = state.story): ViewState => ({
    ...state,
    ...(story ? { story } : {}),
    results: [...state.results, result],
  });

  switch (action) {
    case 'read': {
      const { result, story } = await checks.read(id);
      return add(result, story);
    }
    case 'write': {
      const result = await checks.write(id, newName);
      return add(
        result,
        result.ok && state.story ? { ...state.story, name: newName } : state.story,
      );
    }
    case 'write-without-xsrf':
      return state.story ? add(await checks.writeWithoutXsrf(state.story)) : state;
    case 'events':
      return add(checks.sendEvents(id));
  }
}
