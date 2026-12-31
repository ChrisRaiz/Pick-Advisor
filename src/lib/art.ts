// The file name for a hero or map
export const slug = (name: string) =>
  name.normalize('NFD').toLowerCase().replace(/[^a-z0-9 ]/g, '').replace(/ /g, '-');

// Pictures from the game. They aren't in the repo, and every page works without them.
export const heroScene = (hero: string) => `art/scenes/${slug(hero)}.webp`;
export const heroPortrait = (hero: string) => `art/portraits/${slug(hero)}.webp`;
export const mapPicture = (map: string) => `art/maps/${slug(map)}.webp`;
// Of a rank such as 'Emerald 4' or 'Grandmaster+'
export const rankEmblem = (rank: string) => `art/ranks/${slug(rank.split(/[ +]/)[0])}.webp`;
// Cut out of their scene, so that they can move in front of it
export const heroCutout = (hero: string) => `art/heroes/${slug(hero)}.webp`;
export const heroClip = (hero: string) => `art/clips/${slug(hero)}.webm`;
