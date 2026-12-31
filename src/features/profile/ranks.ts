export const kTiers = ['Bronze', 'Silver', 'Gold', 'Platinum', 'Emerald', 'Diamond', 'Master', 'Grandmaster', 'Champion'];

export const kRankRoles = ['Tank', 'Damage', 'Support'];

// By role, such as 'Emerald 4'. The final rank is the one so far for the current season.
export type SeasonRanks = Record<string, { final?: string, high?: string }>;
// By season, named as in the career import
export type RankHistory = Record<string, SeasonRanks>;

// Lowest first. Division 5 is the lowest of each tier.
export const kRankNames = kTiers.flatMap(tier => [5, 4, 3, 2, 1].map(division => `${tier} ${division}`));

// The place among all ranks, from 0
export function rankValue(rank: string | undefined): number | undefined {
  const value = kRankNames.indexOf(rank);

  return value < 0 ? undefined : value;
}

// '13' is from before seasons restarted every year, and '20265' is season 5 of 2026
const orderOf = (season: string) => season === 'current' ? Infinity
  : season.length > 4 ? Number(season.slice(0, 4)) * 100 + Number(season.slice(4)) : Number(season);

// For sorting, oldest first
export const inSeasonOrder = (a: string, b: string) => orderOf(a) === orderOf(b) ? 0 : orderOf(a) - orderOf(b);

export const seasonLabel = (season: string) => season === 'current' ? 'This season'
  : season.length > 4 ? `${season.slice(0, 4)} S${season.slice(4)}` : `S${season}`;

export function mergeRanks(saved: RankHistory = {}, read: RankHistory): RankHistory {
  if (!Object.keys(read).length) {
    return saved;
  }

  // The current season has another name once it's over
  const { current, ...past } = saved;

  return { ...past, ...read };
}

// The tier to compare the player with in this role
export function rankOf(
  profile: { ranks: Record<string, string>, seasonRanks?: RankHistory } | null, role: string
): string | undefined {
  const tier = profile?.ranks[role] || profile?.seasonRanks?.current?.[role]?.final?.split(' ')[0];

  return ['Grandmaster', 'Champion'].includes(tier) ? 'Grandmaster+' : tier;
}

// The rank to show for a role. A typed tier has no division, so it counts from its lowest.
export function rankNow(
  profile: { ranks: Record<string, string>, seasonRanks?: RankHistory } | null, role: string
): { name: string, value: number } | undefined {
  const exact = profile?.seasonRanks?.current?.[role]?.final;
  const name = exact || profile?.ranks[role];

  return name ? { name, value: rankValue(exact) ?? kTiers.indexOf(name.replace('+', '')) * 5 } : undefined;
}

// Leaves out ranks without a value, then roles and seasons without any
export function withoutGaps(history: RankHistory): RankHistory {
  const full = <T extends object>(all: Record<string, T>) =>
    Object.fromEntries(Object.entries(all).filter(([, one]) => Object.keys(one).length));

  return full(Object.fromEntries(Object.entries(history).map(([season, roles]) => [season, full(Object.fromEntries(
    Object.entries(roles).map(([role, ranks]) => [role, Object.fromEntries(Object.entries(ranks).filter(([, rank]) => rank))])
  ))])));
}
