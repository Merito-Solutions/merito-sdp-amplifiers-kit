import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { beforeEach, describe, expect, it } from 'vitest';

const root = join(import.meta.dirname, '..', '..');
const themeFile = join(root, 'packages', 'sdk', 'theme', 'merito.css');
const theme = readFileSync(themeFile, 'utf8');
const IMPORT = "@import '@merito-sdp-amplifiers/sdk/theme.css';";

/** Every plugin page (index.html or configure.html) in the templates and extensions. */
function pages(): string[] {
  const found: string[] = [];
  for (const base of ['templates', 'extensions']) {
    for (const entry of readdirSync(join(root, base), { recursive: true, encoding: 'utf8' })) {
      if (/(^|\/)(index|configure)\.html$/.test(entry) && !/node_modules|dist/.test(entry)) {
        found.push(join(root, base, entry));
      }
    }
  }
  return found;
}

/** A theme color variable's hex value. */
function token(name: string): string {
  const match = theme.match(new RegExp(`--merito-${name}:\\s*(#[0-9a-f]{6})`, 'i'));
  if (!match?.[1]) throw new Error(`no --merito-${name} color`);
  return match[1];
}

/** WCAG 2 contrast ratio between two hex colors. */
function contrast(a: string, b: string): number {
  const luminance = (hex: string) => {
    const [r, g, b2] = [1, 3, 5].map((i) => {
      const c = Number.parseInt(hex.slice(i, i + 2), 16) / 255;
      return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
    });
    return 0.2126 * (r ?? 0) + 0.7152 * (g ?? 0) + 0.0722 * (b2 ?? 0);
  };
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return ((hi ?? 0) + 0.05) / ((lo ?? 0) + 0.05);
}

describe('Merito theme', () => {
  beforeEach(async ({ annotate }) => {
    await annotate('us#20021', 'work_item');
  });

  it('loads nothing from outside the bundle', () => {
    expect(theme).not.toMatch(/url\(\s*['"]?(https?:)?\/\//);
    expect(theme).not.toMatch(/@import\s+['"]?(url\()?https?:/);
    for (const font of theme.matchAll(/url\('\.\/(fonts\/[^']+)'\)/g)) {
      expect(existsSync(join(root, 'packages', 'sdk', 'theme', font[1] ?? '')), font[1]).toBe(true);
    }
  });

  it.each([
    ['ink', 'white'],
    ['slate', 'white'],
    ['teal', 'white'],
    ['deep-teal', 'white'],
    ['pass', 'white'],
    ['fail', 'white'],
    ['pass', 'pass-fill'],
    ['fail', 'fail-fill'],
    ['slate', 'off-white'],
  ])('gives %s text on %s at least WCAG AA contrast', (text, background) => {
    expect(contrast(token(text), token(background))).toBeGreaterThanOrEqual(4.5);
  });

  it('keeps white button text readable across the button gradient', () => {
    const gradient = theme.match(/--merito-gradient-primary:([^;]+);/)?.[1] ?? '';
    const stops = [...gradient.matchAll(/#[0-9a-f]{6}|var\(--merito-([a-z-]+)\)/gi)].map((m) =>
      m[1] ? token(m[1]) : m[0],
    );
    expect(stops.length).toBeGreaterThan(1);
    for (const stop of stops) expect(contrast('#ffffff', stop), stop).toBeGreaterThanOrEqual(4.5);
  });

  it.each(pages().map((page) => [page.slice(root.length + 1), page]))(
    'themes %s and shows the "by Merito" footer',
    (_label, page) => {
      const html = readFileSync(page, 'utf8');
      expect(html).toMatch(/<footer class="merito-footer">by <a [^>]*>Merito<\/a><\/footer>/);
      expect(html).toContain('rel="noopener noreferrer"');
      const css = readFileSync(join(page, '..', 'src', 'style.css'), 'utf8');
      expect(css.startsWith(IMPORT)).toBe(true);
    },
  );
});
