/**
 * The readiness rules (us#23001): pure functions that decide whether a story is ready to plan and, for
 * each rule that fails, suggest a fix. SDP has no acceptance criteria field, so they are read from the
 * description: an "Acceptance criteria" heading followed by a list, or Given/When/Then scenarios.
 */
import type { ReadinessStory } from './story.ts';

/** The description needs at least this many words outside the acceptance criteria. */
export const MIN_DESCRIPTION_WORDS = 20;

export type RuleId = 'description' | 'acceptance-criteria' | 'estimate' | 'tests';

export interface RuleResult {
  readonly id: RuleId;
  readonly label: string;
  readonly passed: boolean;
  /** What the rule found, such as "12 words". */
  readonly detail: string;
  /** How to fix the story, when the rule fails. */
  readonly fix?: string;
}

export interface Readiness {
  /** True only when every rule passes. */
  readonly ready: boolean;
  readonly passed: number;
  readonly total: number;
  readonly results: readonly RuleResult[];
}

export interface DescriptionParts {
  /** The description's text outside the acceptance criteria and scenarios. */
  readonly narrative: string;
  /** Non-empty list items under the "Acceptance criteria" heading. */
  readonly criteria: readonly string[];
  /** Given/When/Then scenarios: Given lines followed, later, by a Then line. */
  readonly scenarios: number;
}

const LIST_ITEM = '• ';
const ENTITIES: Record<string, string> = {
  amp: '&',
  lt: '<',
  gt: '>',
  quot: '"',
  apos: "'",
  nbsp: ' ',
};

function decodeEntities(text: string): string {
  return text.replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (match, code: string) => {
    if (code[0] === '#') {
      const value =
        code[1]?.toLowerCase() === 'x'
          ? Number.parseInt(code.slice(2), 16)
          : Number.parseInt(code.slice(1), 10);
      return String.fromCodePoint(value);
    }
    return ENTITIES[code.toLowerCase()] ?? match;
  });
}

/** Turns SDP's HTML into lines of text. List items start with a bullet. */
export function linesOf(html: string): string[] {
  const text = html
    .replace(/<(script|style)\b[\s\S]*?<\/\1>/gi, '')
    .replace(/<li\b[^>]*>/gi, `\n${LIST_ITEM}`)
    .replace(/<br\s*\/?>|<\/?(p|div|h[1-6]|ul|ol|li|tr|table|blockquote|pre)\b[^>]*>/gi, '\n')
    .replace(/<[^>]*>/g, '');
  return decodeEntities(text)
    .split('\n')
    .map((line) => line.replace(/\s+/g, ' ').trim())
    .filter((line) => line !== '' && line !== LIST_ITEM.trim());
}

const HEADING = /^acceptance criteria\s*:?\s*(.*)$/i;
const isItem = (line: string) => line.startsWith(LIST_ITEM.trim());
const itemText = (line: string) => line.slice(LIST_ITEM.trim().length).trim();

/** Splits a description into its narrative, its acceptance criteria and its scenarios. */
export function splitDescription(html: string): DescriptionParts {
  const narrative: string[] = [];
  const criteria: string[] = [];
  let scenarios = 0;
  let inCriteria = false;
  let openGiven = false;

  for (const line of linesOf(html)) {
    const heading = HEADING.exec(line);
    if (heading) {
      inCriteria = true;
      if (heading[1]) criteria.push(heading[1]);
      continue;
    }
    if (inCriteria && isItem(line)) {
      criteria.push(itemText(line));
      continue;
    }
    inCriteria = false;

    const step = (isItem(line) ? itemText(line) : line).match(/^(given|when|then|and|but)\b/i);
    if (step) {
      const keyword = step[1]?.toLowerCase();
      if (keyword === 'given') openGiven = true;
      if (keyword === 'then' && openGiven) {
        scenarios++;
        openGiven = false;
      }
      continue;
    }
    narrative.push(isItem(line) ? itemText(line) : line);
  }
  return { narrative: narrative.join(' '), criteria, scenarios };
}

export function countWords(text: string): number {
  return text.split(/\s+/).filter((word) => /[\p{L}\p{N}]/u.test(word)).length;
}

const plural = (count: number, word: string) => `${count} ${word}${count === 1 ? '' : 's'}`;

function result(
  id: RuleId,
  label: string,
  passed: boolean,
  detail: string,
  fix: string,
): RuleResult {
  return passed ? { id, label, passed, detail } : { id, label, passed, detail, fix };
}

export function checkReadiness(story: ReadinessStory): Readiness {
  const parts = splitDescription(story.description);
  const words = countWords(parts.narrative);
  const points = story.storyPoints;

  const results = [
    result(
      'description',
      'Description',
      words >= MIN_DESCRIPTION_WORDS,
      plural(words, 'word'),
      `Describe who needs the story and why in at least ${MIN_DESCRIPTION_WORDS} words, for example: As a <role>, I want <goal> so that <benefit>.`,
    ),
    result(
      'acceptance-criteria',
      'Acceptance criteria',
      parts.criteria.length > 0 || parts.scenarios > 0,
      parts.scenarios > 0 && parts.criteria.length === 0
        ? plural(parts.scenarios, 'scenario')
        : `${parts.criteria.length} ${parts.criteria.length === 1 ? 'criterion' : 'criteria'}`,
      'Add an "Acceptance criteria" heading to the description with a list of testable outcomes, or write Given/When/Then scenarios.',
    ),
    result(
      'estimate',
      'Estimate',
      points !== undefined && points > 0,
      points === undefined ? 'Not estimated' : plural(points, 'point'),
      'Estimate the story in story points with the team.',
    ),
    result(
      'tests',
      'Test coverage',
      story.testCount > 0,
      plural(story.testCount, 'test'),
      "Add or link a test that covers the story, from the story's Tests tab.",
    ),
  ];
  const passed = results.filter((r) => r.passed).length;
  return { ready: passed === results.length, passed, total: results.length, results };
}
