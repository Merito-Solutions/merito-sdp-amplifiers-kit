import { beforeEach, describe, expect, it } from 'vitest';
import {
  checkReadiness,
  countWords,
  linesOf,
  MIN_DESCRIPTION_WORDS,
  splitDescription,
} from './rules.ts';
import type { ReadinessStory } from './story.ts';

const twentyWords =
  'As a release manager I want to see which stories are ready so that sprint planning starts with work the team understands well';

const ready: ReadinessStory = {
  id: '1001',
  name: 'Ready story',
  description: `<p>${twentyWords}</p><p><strong>Acceptance criteria</strong></p><ul><li>Shows ready stories</li><li>Hides the rest</li></ul>`,
  storyPoints: 3,
  phase: 'New',
  testCount: 2,
};

const rule = (story: ReadinessStory, id: string) =>
  checkReadiness(story).results.find((r) => r.id === id);

describe('Story Readiness rules', () => {
  beforeEach(async ({ annotate }) => {
    await annotate('us#23001', 'work_item');
  });

  it('passes a story that meets every rule', () => {
    const readiness = checkReadiness(ready);
    expect(readiness).toMatchObject({ ready: true, passed: 4, total: 4 });
    expect(readiness.results.map((r) => [r.id, r.detail])).toEqual([
      ['description', '23 words'],
      ['acceptance-criteria', '2 criteria'],
      ['estimate', '3 points'],
      ['tests', '2 tests'],
    ]);
    expect(readiness.results.every((r) => r.fix === undefined)).toBe(true);
  });

  it('fails every rule for an empty story, with a fix for each', () => {
    const readiness = checkReadiness({
      ...ready,
      description: '',
      storyPoints: undefined,
      testCount: 0,
    });
    expect(readiness).toMatchObject({ ready: false, passed: 0, total: 4 });
    expect(readiness.results.map((r) => r.detail)).toEqual([
      '0 words',
      '0 criteria',
      'Not estimated',
      '0 tests',
    ]);
    expect(readiness.results.every((r) => r.fix && r.fix.length > 20)).toBe(true);
    expect(readiness.results[0]?.fix).toContain(`at least ${MIN_DESCRIPTION_WORDS} words`);
  });

  it('is not ready when any single rule fails', () => {
    const failing = checkReadiness({ ...ready, testCount: 0 });
    expect(failing).toMatchObject({ ready: false, passed: 3 });
  });

  describe('description', () => {
    it('counts only words outside the acceptance criteria and scenarios', () => {
      const description = `<p>Short intro.</p><p>Acceptance criteria:</p><ul><li>${twentyWords}</li></ul><p>Given a user</p><p>Then ${twentyWords}</p>`;
      const result = rule({ ...ready, description }, 'description');
      expect(result).toMatchObject({ passed: false, detail: '2 words' });
    });

    it(`needs ${MIN_DESCRIPTION_WORDS} words`, () => {
      const words = (n: number) => Array.from({ length: n }, (_, i) => `w${i}`).join(' ');
      expect(rule({ ...ready, description: words(19) }, 'description')?.passed).toBe(false);
      expect(rule({ ...ready, description: words(20) }, 'description')).toMatchObject({
        passed: true,
        detail: '20 words',
      });
    });

    it('treats HTML-only descriptions as empty', () => {
      const description = '<p>&nbsp;</p><p><br/></p><ul><li></li></ul><script>var a = 1;</script>';
      expect(rule({ ...ready, description }, 'description')?.detail).toBe('0 words');
    });

    it('ignores punctuation and counts a single word', () => {
      expect(countWords(' - — word ! ')).toBe(1);
      expect(rule({ ...ready, description: 'word' }, 'description')?.detail).toBe('1 word');
    });
  });

  describe('acceptance criteria', () => {
    it('accepts a heading in any element, with or without a colon', () => {
      for (const heading of [
        '<h3>Acceptance Criteria</h3>',
        '<p><b>ACCEPTANCE CRITERIA:</b></p>',
        '<div>acceptance criteria</div>',
      ]) {
        const description = `${heading}<ol><li>Works</li></ol>`;
        expect(rule({ ...ready, description }, 'acceptance-criteria')).toMatchObject({
          passed: true,
          detail: '1 criterion',
        });
      }
    });

    it('accepts criteria written after the heading on the same line', () => {
      const description = '<p>Acceptance criteria: the export includes every column</p>';
      expect(splitDescription(description).criteria).toEqual(['the export includes every column']);
    });

    it('fails a heading with no items or only empty items', () => {
      const description =
        '<p><strong>Acceptance criteria</strong></p><ul><li>&nbsp;</li><li></li></ul>';
      expect(rule({ ...ready, description }, 'acceptance-criteria')?.passed).toBe(false);
    });

    it('fails a list that is not under the heading', () => {
      const description = '<ul><li>One</li></ul><p>Acceptance criteria</p><p>See the spec.</p>';
      expect(splitDescription(description)).toMatchObject({
        criteria: [],
        narrative: 'One See the spec.',
      });
    });

    it('accepts Given/When/Then scenarios instead, in paragraphs or lists', () => {
      const description =
        '<p>Given a story</p><p>When I open the panel</p><p>Then I see its readiness</p><ul><li>Given two stories</li><li>And one is ready</li><li>Then only one is ready</li></ul>';
      expect(rule({ ...ready, description }, 'acceptance-criteria')).toMatchObject({
        passed: true,
        detail: '2 scenarios',
      });
    });

    it('needs a Then after a Given to count a scenario', () => {
      const description = '<p>Then something</p><p>Given a story</p><p>When nothing follows</p>';
      expect(splitDescription(description).scenarios).toBe(0);
      expect(
        rule({ ...ready, description: '<p>Given x</p><p>Then y</p>' }, 'acceptance-criteria')
          ?.detail,
      ).toBe('1 scenario');
    });

    it('reports criteria when a description has both', () => {
      const description =
        '<p>Acceptance criteria</p><ul><li>One</li></ul><p>Given a</p><p>Then b</p>';
      expect(rule({ ...ready, description }, 'acceptance-criteria')?.detail).toBe('1 criterion');
    });
  });

  describe('estimate', () => {
    it('needs story points greater than zero', () => {
      expect(rule({ ...ready, storyPoints: 0 }, 'estimate')).toMatchObject({
        passed: false,
        detail: '0 points',
      });
      expect(rule({ ...ready, storyPoints: 1 }, 'estimate')).toMatchObject({
        passed: true,
        detail: '1 point',
      });
    });
  });

  describe('test coverage', () => {
    it('needs at least one covering test', () => {
      expect(rule({ ...ready, testCount: 1 }, 'tests')).toMatchObject({
        passed: true,
        detail: '1 test',
      });
      expect(rule({ ...ready, testCount: 0 }, 'tests')?.fix).toContain('Tests tab');
    });
  });

  it('turns HTML into lines and decodes entities', () => {
    expect(
      linesOf(
        '<p>Tom &amp; Jerry &lt;3 &quot;x&quot; &apos;y&#39; &#x41;&#66; &unknown;</p><br><style>p{}</style>',
      ),
    ).toEqual([`Tom & Jerry <3 "x" 'y' AB &unknown;`]);
  });
});
