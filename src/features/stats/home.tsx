import type { ReactNode } from 'react';
import { Card } from '../../components/card';
import { kRankNames, rankValue } from '../profile/ranks';
import { findings, findingText, kFewestGames, rankRows, shownSeason } from './compare';
import type { Finding } from './compare';
import type { Stats } from './load-stats';
import { RankChart, RankTable } from './rank-chart';
import { WinRateChart, WinRateTable } from './win-rate-chart';

// Two points make a line, but not a history
const kFewestSeasons = 3;
const kMostHeroes = 8;

const Tile = ({ label, value, note }: { label: string, value: ReactNode, note: string }) => (
  <div className="rounded-xl border bg-panel p-5">
    <p className="text-[13px] text-muted">{label}</p>
    <p className="mt-1 truncate text-2xl font-bold text-text">{value}</p>
    <p className="mt-1 text-[13px] text-muted">{note}</p>
  </div>
);

const Findings = ({ title, mark, list, others, empty }: {
  title: string, mark: string, list: Finding[], others: Map<string, string>, empty: string
}) => (
  <div>
    <h3 className="mb-2 text-sm font-bold text-text">{title}</h3>
    {list.length ? (
      <ul className="flex list-none flex-col gap-3">
        {list.map(finding => (
          <li key={finding.hero + finding.name} className="flex gap-3 text-sm leading-snug">
            <span aria-hidden="true" className="w-3 text-center font-bold text-accent">{mark}</span>
            <span className="text-text">
              {finding.hero}: {findingText(finding)}
              <span className="block text-[13px] text-muted">than {others.get(finding.hero)}, over {finding.games} games</span>
            </span>
          </li>
        ))}
      </ul>
    ) : <p className="text-[13px] text-muted">{empty}</p>}
  </div>
);

export function Overview({ profile, heroes }: Stats) {
  const career = Object.entries(profile?.career || {}).filter(([, { games }]) => games);
  const games = career.reduce((sum, [, hero]) => sum + hero.games, 0);
  const wins = career.reduce((sum, [, hero]) => sum + hero.wins, 0);
  const rates = career.filter(([, hero]) => hero.games >= kFewestGames).sort(([, a], [, b]) => b.games - a.games)
    .slice(0, kMostHeroes).map(([name, hero]) => ({ name, games: hero.games, winRate: Math.round(hero.wins / hero.games * 100) }))
    .sort((a, b) => b.winRate - a.winRate);
  const [favourite] = career.sort(([, a], [, b]) => b.games - a.games);
  const history = profile?.seasonRanks || {};
  const ranks = rankRows(history);
  const highest = Math.max(-1, ...Object.values(history).flatMap(roles => Object.values(roles)
    .flatMap(({ final, high }) => [rankValue(final) ?? -1, rankValue(high) ?? -1])));
  const { strengths, toImprove } = findings(heroes.map(({ hero, seasons }) => {
    const { rows, games: played } = seasons[shownSeason(seasons)];

    return { hero, games: played, rows };
  }));
  const others = new Map(heroes.map(line => [line.hero, line.others]));

  return (
    <div className="grid grid-cols-12 gap-4">
      <div className="col-span-12 grid grid-cols-4 gap-4">
        <Tile label="Ranked games" value={games.toLocaleString('en-US')} note="From your import or setup" />
        <Tile label="Win rate" value={games ? `${Math.round(wins / games * 100)}%` : '–'} note={`${wins.toLocaleString('en-US')} won, without draws`} />
        <Tile label="Most played" value={favourite?.[0] || '–'} note={favourite ? `${favourite[1].games} ranked games` : 'No ranked games yet'} />
        <Tile label="Highest rank" value={kRankNames[highest] || '–'} note={highest < 0 ? 'No ranks imported yet' : `Best of ${ranks.length} imported season${ranks.length === 1 ? '' : 's'}`} />
      </div>
      <Card
        title="Rank through the seasons" className="col-span-7"
        note="Where each season ended, and where you are now."
        table={ranks.length >= kFewestSeasons && <RankTable history={history} />}
      >
        {ranks.length >= kFewestSeasons ? <RankChart rows={ranks} /> : (
          <p className="text-sm leading-relaxed text-muted">
            This needs your rank in at least {kFewestSeasons} seasons, and {ranks.length || 'none'} {ranks.length === 1 ? 'is' : 'are'} saved.
            If you've been ranked in more, import your stats and answer yes to reading your ranks.
          </p>
        )}
      </Card>
      <Card title="What stands out" className="col-span-5" note="Your averages next to other players of your rank on the same hero.">
        {heroes.length ? (
          <div className="flex flex-col gap-5">
            <Findings title="Strengths" mark="+" list={strengths} others={others} empty="Nothing is 10% or more above your rank yet." />
            <Findings title="Areas to work on" mark="–" list={toImprove} others={others} empty="Nothing is 10% or more below your rank." />
            <p className="text-[13px] leading-snug text-muted">
              Averages can't show positioning, timing or teamwork, and a different playstyle can explain a gap.
            </p>
          </div>
        ) : (
          <p className="text-sm leading-relaxed text-muted">
            This needs your averages. Import your stats and open the Statistics page of the heroes you play most.
          </p>
        )}
      </Card>
      <Card
        title="Win rate by hero" className="col-span-12"
        note={`Your most played heroes with at least ${kFewestGames} ranked games.`}
        table={rates.length > 0 && <WinRateTable rows={rates} what="Hero" />}
      >
        {rates.length ? <WinRateChart rows={rates} /> : <p className="text-sm text-muted">No hero has that many games yet.</p>}
      </Card>
    </div>
  );
}
