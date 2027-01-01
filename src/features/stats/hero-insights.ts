import { matchup, synergy } from '../advice/predict';
import type { Baseline } from '../advice/predict';
import { inSeasonOrder, seasonLabel } from '../profile/ranks';
import { compareHero, findingText, kFewestGames } from './compare';
import type { HeroSeason } from './load-stats';
import type { MatchStats } from './match-stats';

// Points of win chance that something adds to a hero's usual win rate
export interface Edge {
  name: string;
  points: number;
}

export interface Edges {
  best: Edge[];
  worst: Edge[];
}

export interface Insight {
  amount: string;
  text: string;
  detail: string;
  // Left out when it's neither
  isGood?: boolean;
}

interface Facts {
  hero: string;
  role: string;
  // Who the baseline is about, such as 'Emerald players'
  others: string;
  // Over every imported season
  totals?: { games: number, wins: number };
  allGames: number;
  baseline: Baseline;
  seasons: Record<string, HeroSeason>;
}

const kMostEdges = 4;
const kSmallestEdge = 1;
// A win rate moves more by chance than the averages do
const kFewestForWins = 20;
const kSmallestWinGap = 2;
const kSmallestChange = 10;
const kMostChanges = 3;
const kOftenBanned = 10;
const kOftenPlayed = 25;

const round = (value: number) => Math.round(value * 10) / 10;
const signed = (value: number) => `${value > 0 ? '+' : ''}${value}`;

function edges(all: Edge[]): Edges {
  const best = (sign: 1 | -1) => all.filter(({ points }) => points * sign >= kSmallestEdge)
    .sort((a, b) => (b.points - a.points) * sign).slice(0, kMostEdges);

  return { best: best(1), worst: best(-1) };
}

// Where, against whom and with whom other players do better or worse than usual on this hero
export function edgesOn(baseline: Baseline, hero: string, heroes: string[]) {
  const others = heroes.filter(name => name !== hero);

  return {
    maps: edges(Object.entries(baseline.maps).map(([name, points]) => ({ name, points: points[hero] ?? 0 }))),
    enemies: edges(others.map(name => ({ name, points: matchup(baseline, hero, name) }))),
    partners: edges(others.map(name => ({ name, points: synergy(baseline, hero, name) })))
  };
}

export const matchesOn = (matches: MatchStats[], hero: string) => matches.filter(({ heroes }) => heroes.includes(hero));

export function recordOf(matches: MatchStats[], hero: string, map?: string) {
  const played = matchesOn(matches, hero).filter(match => !map || match.map === map);
  const count = (result: string) => played.filter(match => match.result === result).length;

  return { won: count('victory'), lost: count('defeat') };
}

// The stats on the hero's own page in the match reports: percents as they are, and the others per 10 minutes
export function reportAverages(matches: MatchStats[], hero: string) {
  const reports = matches.flatMap(({ heroStats }) => heroStats?.[hero] ? [heroStats[hero]] : []);
  const names = Array.from(new Set(reports.flatMap(({ stats }) => Object.keys(stats))));

  return {
    matches: reports.length,
    averages: names.map(name => {
      const shown = reports.filter(({ stats }) => name in stats);
      const isPercent = shown[0].stats[name].endsWith('%');
      const minutes = shown.reduce((sum, report) => sum + report.minutes, 0);
      const total = shown.reduce((sum, { stats, minutes: played }) => sum + parseFloat(stats[name]) * (isPercent ? played : 10), 0);

      return { name, value: round(total / minutes), unit: isPercent ? '%' : '' };
    })
  };
}

const winRate = ({ won, lost }: HeroSeason) => won / (won + lost) * 100;

// What changed between the two newest seasons with enough games
function changes({ role, seasons }: Facts): Insight[] {
  const [now, before] = Object.keys(seasons).filter(season => seasons[season].games >= kFewestGames).sort(inSeasonOrder).reverse();

  if (!before) {
    return [];
  }

  const games = `${seasons[now].games} games now, ${seasons[before].games} then`;
  const isEnough = [now, before].every(season => seasons[season].won + seasons[season].lost >= kFewestForWins);
  const gap = isEnough ? Math.round(winRate(seasons[now]) - winRate(seasons[before])) : 0;

  return [
    ...(Math.abs(gap) >= kSmallestWinGap ? [{
      amount: signed(gap), text: `points of win rate since ${seasonLabel(before)}`, detail: games, isGood: gap > 0
    }] : []),
    ...compareHero(seasons[now], seasons[before].averages, role).filter(({ better }) => Math.abs(better) >= kSmallestChange)
      .sort((a, b) => Math.abs(b.better) - Math.abs(a.better)).slice(0, kMostChanges).map(row => {
        const [amount, ...text] = findingText(row).split(' ');

        return { amount, text: `${text.join(' ')} than in ${seasonLabel(before)}`, detail: games, isGood: row.better > 0 };
      })
  ];
}

// What is worth knowing about the player on this hero
export function findInsights(facts: Facts): Insight[] {
  const { hero, others, totals, allGames, baseline } = facts;
  const typical = baseline.heroes[hero]?.win;
  const own = totals ? totals.wins / totals.games * 100 : 0;
  const gap = round(own - typical);
  const banned = baseline.bans?.['All Maps']?.[hero];
  const share = totals ? Math.round(totals.games / allGames * 100) : 0;

  return [
    ...(totals?.games >= kFewestForWins && Math.abs(gap) >= kSmallestWinGap ? [{
      amount: signed(Math.round(gap)), text: `points of win rate next to ${others}`, isGood: gap > 0,
      detail: `You win ${Math.round(own)}% over ${totals.games} games, and they win ${Math.round(typical)}%`
    }] : []),
    ...changes(facts),
    ...(banned >= kOftenBanned ? [{
      amount: `${Math.round(banned)}%`, text: 'of matches have this hero banned', detail: `Among ${others}. Keep a second hero ready.`
    }] : []),
    ...(totals?.games >= kFewestForWins && share >= kOftenPlayed ? [{
      amount: `${share}%`, text: 'of your ranked games are on this hero', detail: `${totals.games} of ${allGames} games`
    }] : [])
  ];
}
