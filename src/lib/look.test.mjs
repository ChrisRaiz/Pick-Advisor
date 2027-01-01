import assert from 'node:assert/strict';
import fs from 'node:fs';
import { test } from 'node:test';
import { kHeroHues } from './hero-hues.ts';
import { kPatterns, kThemes, setLook, setThemeHero, startLook } from './look.ts';

const css = fs.readFileSync(new URL('../styles/themes.css', import.meta.url), 'utf8');
const block = theme => css.match(new RegExp(`\\[data-theme="${theme}"\\] \\{([^}]*)\\}`))?.[1] || '';
// How bright a colour is, from 0 to 1
const fromHex = colour => {
  const [r, g, b] = [1, 3, 5].map(at => parseInt(colour.slice(at, at + 2), 16) / 255)
    .map(part => part <= 0.04045 ? part / 12.92 : ((part + 0.055) / 1.055) ** 2.4);

  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
const fromOklch = (lightness, chroma, hue) => {
  const a = chroma * Math.cos(hue * Math.PI / 180);
  const b = chroma * Math.sin(hue * Math.PI / 180);
  const l = (lightness + 0.3963377774 * a + 0.2158037573 * b) ** 3;
  const m = (lightness - 0.1055613458 * a - 0.0638541728 * b) ** 3;
  const s = (lightness - 0.0894841775 * a - 1.291485548 * b) ** 3;
  const inScreen = part => Math.max(0, Math.min(1, part));

  return 0.2126 * inScreen(4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s) +
    0.7152 * inScreen(-1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s) +
    0.0722 * inScreen(-0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s);
};
const brightness = (theme, hue, accentHue) => ({
  ...Object.fromEntries(Object.entries({
    text: '#f3f5ff', good: '#3ddc9f', bad: '#ff8573', tank: '#338ced', damage: '#e76624', support: '#00a888'
  }).map(([name, colour]) => [name, fromHex(colour)])),
  ...Object.fromEntries([...block(theme).matchAll(/--color-([\w-]+): (#[0-9a-f]{6});/g)].map(([, name, colour]) => [name, fromHex(colour)])),
  ...Object.fromEntries([...block(theme).matchAll(/--color-([\w-]+): oklch\(([\d.]+) ([\d.]+) var\(--(accent-)?hue/g)]
    .map(([, name, lightness, chroma, isAccent]) => [name, fromOklch(Number(lightness), Number(chroma), isAccent ? accentHue : hue)]))
});
const contrast = (a, b) => (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
const apart = (a, b) => Math.min(Math.abs(a - b), 360 - Math.abs(a - b));

function checkReadable(colours, label) {
  for (const under of ['page', 'panel', 'panel-light', 'raised']) {
    for (const text of ['text', 'muted', 'accent', 'accent-soft', 'good', 'bad']) {
      assert.ok(contrast(colours[text], colours[under]) >= 4.5, `${label}: ${text} on ${under}`);
    }
  }

  for (const role of ['tank', 'damage', 'support']) {
    assert.ok(contrast(colours[role], colours['panel-light']) >= 3, `${label}: ${role} in a chart`);
  }

  assert.ok(contrast(colours['on-accent'], colours.accent) >= 4.5, `${label}: on-accent on accent`);
}

for (const theme of Object.keys(kThemes).filter(name => name !== 'hero')) {
  test(`${theme} keeps every text readable`, () => checkReadable(brightness(theme), theme));
}

test("every hero's colours keep every text readable", () => {
  Object.entries({ none: [268, 66], ...kHeroHues }).forEach(([hero, hues]) => checkReadable(brightness('hero', ...hues), hero));
});

test("no hero's colour looks like good or bad", () => {
  Object.entries(kHeroHues).forEach(([hero, [, accent]]) => assert.ok(apart(accent, 163) >= 20 && apart(accent, 28) >= 20, hero));
});

test('the theme follows the hero, and a hero without colours gets the usual ones', () => {
  const style = new Map();

  globalThis.document = { documentElement: { style: {
    setProperty: (name, value) => style.set(name, value), removeProperty: name => style.delete(name)
  } } };
  setThemeHero('Vendetta');
  assert.deepEqual([...style.values()], kHeroHues.Vendetta.map(String));
  setThemeHero('Somebody New');
  assert.equal(style.size, 0);
});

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
