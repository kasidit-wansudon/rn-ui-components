/** @jest-environment node */
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import postcss from 'postcss';
import tailwind from 'tailwindcss';

const preset = require('../tailwind-preset');
const source = join(__dirname, '../src');
const files = readdirSync(source).filter((name) => name.endsWith('.tsx'));

test('every class in the source exists: a typo would only be seen by eye', async () => {
  const config = {
    content: files.map((name) => join(source, name)),
    presets: [require('nativewind/preset'), preset],
  };
  const { root } = await postcss([tailwind(config)]).process('@tailwind utilities;', { from: undefined });
  const known = new Set<string>();
  root.walkRules((rule) => {
    for (const [, name] of rule.selector.matchAll(/\.((?:\\.|[\w-])+)/g)) known.add(name!.replace(/\\/g, ''));
  });

  const used = new Set<string>();
  for (const name of files) {
    const code = readFileSync(join(source, name), 'utf8');
    for (const [, text] of code.matchAll(/'([^'\n]*)'|className="([^"]*)"/g)) add(text);
    for (const [, text] of code.matchAll(/className="([^"]*)"/g)) add(text);
  }
  function add(text: string | undefined) {
    // Words that look like utilities: `px-4`, `text-ui-ink`, `active:opacity-70`.
    for (const word of (text ?? '').split(' ')) if (/^(?:[a-z]+:)?[a-z]+(?:-[a-z0-9./]+)+$/.test(word)) used.add(word);
  }
  const elsewhere = /^(react-|\.\/|current-password|toast-|use-|data-|box-none)/;
  const missing = [...used].filter((word) => !known.has(word) && !elsewhere.test(word));
  expect(used.size).toBeGreaterThan(40);
  expect(missing).toEqual([]);
});

function contrast(a: string, b: string): number {
  const light = (color: string) => {
    const [r, g, bl] = color.split(' ').map((channel) => {
      const c = Number(channel) / 255;
      return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
    }) as [number, number, number];
    return 0.2126 * r + 0.7152 * g + 0.0722 * bl;
  };
  const [high, low] = [light(a), light(b)].sort((x, y) => y - x) as [number, number];
  return (high + 0.05) / (low + 0.05);
}

describe.each(['light', 'dark'])('contrast, %s', (scheme) => {
  const colors = preset.palettes[scheme] as Record<string, string>;
  test.each([
    ['ink', 'page'],
    ['ink', 'surface'],
    ['ink', 'sunken'],
    ['soft', 'page'],
    ['soft', 'surface'],
    ['accent', 'page'],
    ['accent', 'surface'],
    ['danger', 'page'],
    ['danger', 'surface'],
    ['on-accent', 'accent'],
    ['on-danger', 'danger'],
  ])('%s on %s reaches 4.5:1 (WCAG AA)', (text, background) => {
    expect(contrast(colors[text]!, colors[background]!)).toBeGreaterThanOrEqual(4.5);
  });
});
