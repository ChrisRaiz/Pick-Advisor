import { careerError, sameCareer } from './profile';
import type { Profile } from './profile';
import type { RankHistory } from './ranks';

// The setup answers while they're being typed
export interface ProfileForm {
  format: Profile['format'];
  // By ladder, empty when not set
  ranks: Record<string, string>;
  heroes: Record<string, { played: boolean, games: string, wins: string }>;
  // Heroes known to have no ranked games
  zeros: string[];
}

export function formFrom(profile: Profile | null, heroes: string[]): ProfileForm {
  const career = profile?.career || {};

  return {
    format: profile?.format || '5v5',
    ranks: { ...profile?.ranks },
    heroes: Object.fromEntries(heroes.map(hero => [hero, {
      played: !!profile?.heroes.includes(hero),
      games: career[hero] ? String(career[hero].games) : '',
      wins: career[hero] ? String(career[hero].wins) : ''
    }])),
    zeros: heroes.filter(hero => career[hero] && !career[hero].games)
  };
}

// The answers to save, or the hero whose numbers can't be right
export function profileFrom(form: ProfileForm, { saved, imported, seasonRanks, now }: {
  saved: Profile | null,
  // What the import being checked read
  imported?: Required<Pick<Profile, 'hours' | 'stats'>>,
  seasonRanks: RankHistory,
  now: number
}): { profile: Profile } | { hero: string, problem: string } {
  const heroes = Object.keys(form.heroes).filter(hero => form.heroes[hero].played);
  const career: Profile['career'] = Object.fromEntries(form.zeros.map(hero => [hero, { games: 0, wins: 0 }]));

  for (const hero of heroes) {
    const [games, wins] = [form.heroes[hero].games.trim(), form.heroes[hero].wins.trim()];
    const problem = careerError(games, wins);

    if (problem) {
      return { hero, problem };
    }
    if (Number(games)) {
      career[hero] = { games: Number(games), wins: Number(wins) };
    }
  }

  const profile: Profile = {
    format: form.format,
    ranks: Object.fromEntries(Object.entries(form.ranks).filter(([, rank]) => rank)),
    heroes, career,
    // Changing only a rank or a hero doesn't bring the totals up to date
    savedAt: saved && !imported && sameCareer(saved.career, career) ? saved.savedAt : now
  };

  if (Object.keys(imported?.hours || {}).length) {
    Object.assign(profile, { hours: imported.hours, hoursAt: now });
  } else if (saved?.hours) {
    Object.assign(profile, { hours: saved.hours, hoursAt: saved.hoursAt ?? saved.savedAt });
  }

  if (Object.keys(imported?.stats || {}).length) {
    Object.assign(profile, { stats: imported.stats, statsAt: now });
  } else if (saved?.stats) {
    Object.assign(profile, { stats: saved.stats, statsAt: saved.statsAt });
  }

  if (Object.keys(seasonRanks).length) {
    profile.seasonRanks = seasonRanks;
  }

  return { profile };
}
