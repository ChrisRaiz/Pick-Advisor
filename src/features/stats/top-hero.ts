import type { Profile } from '../profile/profile';

export interface TopHero {
  name: string;
  isThisSeason: boolean;
}

const most = (games: [string, number][]) => games.filter(([, count]) => count > 0).sort(([, a], [, b]) => b - a)[0]?.[0];

// The hero the player has the most ranked games on this season, or of all when there are none this season
export function topHero(profile: Profile | null): TopHero | undefined {
  const now = most(Object.entries(profile?.stats || {}).map(([hero, seasons]) => [hero, seasons.current?.games]));
  const name = now || most(Object.entries(profile?.career || {}).map(([hero, { games }]) => [hero, games]));

  return name && { name, isThisSeason: !!now };
}
