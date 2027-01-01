// The names match data-theme and data-pattern in themes.css. The first of each is the default.
export const kThemes = { midnight: 'Midnight', crimson: 'Crimson', violet: 'Violet', aurora: 'Aurora', graphite: 'Graphite' };
export const kPatterns = { honeycomb: 'Honeycomb', shards: 'Shards', waves: 'Waves', grid: 'Grid', none: 'Plain' };

const kChoices = { theme: kThemes, pattern: kPatterns };

export type Look = keyof typeof kChoices;

export function lookNow(look: Look): string {
  const saved = localStorage.getItem(look);

  return saved in kChoices[look] ? saved : Object.keys(kChoices[look])[0];
}

export function setLook(look: Look, name: string) {
  localStorage.setItem(look, name);
  document.documentElement.dataset[look] = name;
}

export function startLook() {
  document.documentElement.dataset.theme = lookNow('theme');
  document.documentElement.dataset.pattern = lookNow('pattern');
}
