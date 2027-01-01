// The file name for a hero or map
export const slug = (name: string) =>
  name.normalize('NFD').toLowerCase().replace(/[^a-z0-9 ]/g, '').replace(/ /g, '-');

// Pictures from the game. They aren't in the repo, and every page works without them.
export const heroScene = (hero: string) => `art/scenes/${slug(hero)}.avif`;
export const heroPortrait = (hero: string) => `art/portraits/${slug(hero)}.avif`;
export const mapPicture = (map: string) => `art/maps/${slug(map)}.avif`;
// Of a rank such as 'Emerald 4' or 'Grandmaster+'
export const rankEmblem = (rank: string) => `art/ranks/${slug(rank.split(/[ +]/)[0])}.webp`;
// What the scene looks like without the hero, and their outline above how near each part of them is
export const heroBehind = (hero: string) => `art/behind/${slug(hero)}.webp`;
export const heroShape = (hero: string) => `art/shapes/${slug(hero)}.webp`;
export const heroClip = (hero: string) => `art/clips/${slug(hero)}.webm`;
