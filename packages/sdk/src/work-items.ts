/**
 * Work item subtypes (defect#19026). SDP can show a plugin set to one subtype, such as story, on other
 * work items too, so a read like GET stories/<id> answers 404 for a defect. These helpers tell that case
 * apart from a real failure.
 */
import { type RestClient, SdpRestError } from './rest.ts';

/** The selected work item isn't the subtype the plugin works with. */
export class WrongSubtypeError extends Error {
  constructor(
    readonly id: string,
    /** The item's subtype, such as defect or quality_story. */
    readonly subtype: string,
    /** The subtype the plugin expected, such as story. */
    readonly expected: string,
  ) {
    super(`Work item ${id} is ${subtypeLabel(subtype)}, not ${subtypeLabel(expected)}`);
    this.name = 'WrongSubtypeError';
  }
}

const LABELS: Readonly<Record<string, string>> = {
  story: 'a user story',
  defect: 'a defect',
  quality_story: 'a quality story',
  feature: 'a feature',
  epic: 'an epic',
};

/** A readable name for a subtype, with its article: "a defect", "a quality story". */
export function subtypeLabel(subtype: string): string {
  const known = LABELS[subtype];
  if (known) return known;
  const words = subtype.replace(/_/g, ' ');
  return /^[aeiou]/i.test(words) ? `an ${words}` : `a ${words}`;
}

/**
 * Runs load, which reads the work item as the expected subtype. When it fails with HTTP 404, asks SDP for
 * the item's subtype: if that's a different subtype, throws WrongSubtypeError. Otherwise, including when
 * the lookup fails too, rethrows load's own error. A load that succeeds costs no extra request.
 */
export async function expectSubtype<T>(
  api: RestClient,
  id: string,
  expected: string,
  load: () => Promise<T>,
): Promise<T> {
  try {
    return await load();
  } catch (error) {
    if (!(error instanceof SdpRestError) || error.status !== 404) throw error;
    let subtype: string | undefined;
    try {
      subtype =
        (await api.get<{ subtype?: string | null }>(`work_items/${id}`, { fields: ['subtype'] }))
          .subtype ?? undefined;
    } catch {
      throw error;
    }
    if (subtype && subtype !== expected) throw new WrongSubtypeError(id, subtype, expected);
    throw error;
  }
}
