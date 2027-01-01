import assert from 'node:assert/strict';
import fs from 'node:fs';
import { test } from 'node:test';
import { kPatterns, kThemes, setLook, startLook } from './look.ts';

const css = fs.readFileSync(new URL('../styles/themes.css', import.meta.url), 'utf8');
const coloursOf = theme => Object.fromEntries(
  [...(css.match(new RegExp(`\\[data-theme="${theme}"\\] \\{([^}]*)\\}`))?.[1] || '').matchAll(/--color-([\w-]+): (#[0-9a-f]{6});/g)]
    .map(([, name, colour]) => [name, colour])
);
const light = colour => {
  const [r, g, b] = [1, 3, 5].map(at => parseInt(colour.slice(at, at + 2), 16) / 255)
    .map(part => part <= 0.04045 ? part / 12.92 : ((part + 0.055) / 1.055) ** 2.4);

  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
const contrast = (a, b) => {
  const [low, high] = [light(a), light(b)].sort((x, y) => x - y);

  return (high + 0.05) / (low + 0.05);
};

for (const theme of Object.keys(kThemes)) {
  test(`${theme} keeps every text readable`, () => {
    const colours = coloursOf(theme);

    for (const under of ['page', 'panel', 'panel-light', 'raised']) {
      for (const text of ['text', 'muted', 'accent', 'accent-soft', 'good', 'bad']) {
        const colour = { text: '#f3f5ff', good: '#3ddc9f', bad: '#ff8573', ...colours }[text];

        assert.ok(contrast(colour, colours[under]) >= 4.5, `${text} on ${under}`);
      }
    }

    assert.ok(contrast(colours['on-accent'], colours.accent) >= 4.5, 'on-accent on accent');
  });
}

test('the chosen look comes back, and an unknown one becomes the default', () => {
  const saved = {};

  globalThis.localStorage = { getItem: key => saved[key] ?? null, setItem: (key, value) => { saved[key] = value; } };
  globalThis.document = { documentElement: { dataset: {} } };
  setLook('theme', 'violet');
  saved.pattern = 'removed-style';
  document.documentElement.dataset = {};
  startLook();

  assert.deepEqual(document.documentElement.dataset, { theme: 'violet', pattern: 'honeycomb' });
});

test('every background style has its drawing', () => {
  Object.keys(kPatterns).forEach(pattern => assert.match(css, new RegExp(`\\[data-pattern="${pattern}"\\]`)));
});
