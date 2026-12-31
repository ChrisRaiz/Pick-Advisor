import { animate } from 'animejs';
import { useState } from 'react';
import type { CSSProperties, ReactNode } from 'react';
import { Button } from '../../components/button';
import { Card, Note } from '../../components/card';
import { CountUp } from '../../components/count-up';
import { PageTitle } from '../../components/page-title';
import { Tab, TabList, Tabs } from '../../components/tabs';
import { useAnimation } from '../../lib/animate';
import { kRankNames, kRankRoles, rankNow, rankValue } from '../profile/ranks';
import { findings, findingText, kFewestGames, rankRows, shownSeason } from './compare';
import type { Finding } from './compare';
import type { Stats } from './load-stats';
import { MatchList } from './match-list';
import { RankChart, RankTable } from './rank-chart';
import { RankDial } from './rank-dial';
import { tierColour } from './tier-colour';
import { WinRateChart, WinRateTable } from './win-rate-chart';

// Two points make a line, but not a history
const kFewestSeasons = 3;
const kMostHeroes = 8;
const kLatest = 4;

const Fact = ({ label, children }: { label: string, children: ReactNode }) => (
  <div className="flex min-w-0 flex-col-reverse">
    <dt className="text-sm text-text/85">{label}</dt>
    <dd className="display truncate pr-1 text-4xl text-text">{children}</dd>
  </div>
);

const Findings = ({ title, look, list, others, empty }: {
  title: string, look: string, list: Finding[], others: Map<string, string>, empty: string
}) => (
  <div>
    <h3 className="mb-2 text-[15px] font-semibold text-text">{title}</h3>
    {list.length ? (
      <ul className="flex flex-col gap-3">
        {list.map(finding => {
          const [amount, ...rest] = findingText(finding).split(' ');

          return (
            <li key={finding.hero + finding.name} className="flex items-center gap-4">
              <span className={`display w-[72px] shrink-0 text-right text-4xl ${look}`}>{amount}</span>
              <span className="text-[15px] leading-snug text-text">
                {rest.join(' ')} as {finding.hero}
                <span className="block text-sm text-muted">than {others.get(finding.hero)}, over {finding.games} games</span>
              </span>
            </li>
          );
        })}
      </ul>
    ) : <p className="text-sm text-muted">{empty}</p>}
  </div>
);

function Banner({ stats: { profile }, onImport, onType }: { stats: Stats, onImport: () => void, onType: () => void }) {
  const ladders = profile?.format === '6v6' ? ['Open Queue'] : kRankRoles;
  const ranked = ladders.filter(ladder => rankNow(profile, ladder))
    .sort((a, b) => rankNow(profile, b).value - rankNow(profile, a).value);
  const [chosen, setChosen] = useState<string>();
  const ladder = chosen && ladders.includes(chosen) ? chosen : ranked[0] || ladders[0];
  const rank = rankNow(profile, ladder);
  const history = profile?.seasonRanks || {};
  const high = rankValue(history.current?.[ladder]?.high);
  const best = Math.max(-1, ...Object.values(history).flatMap(roles =>
    [rankValue(roles[ladder]?.final) ?? -1, rankValue(roles[ladder]?.high) ?? -1]));
  const career = Object.entries(profile?.career || {}).filter(([, { games }]) => games);
  const games = career.reduce((sum, [, hero]) => sum + hero.games, 0);
  const wins = career.reduce((sum, [, hero]) => sum + hero.wins, 0);
  const [favourite] = career.sort(([, a], [, b]) => b.games - a.games);
  const root = useAnimation<HTMLElement>(() => {
    animate('.name', { x: [120, 0], opacity: [0, 1], duration: 1100, ease: 'outExpo' });
  }, []);

  return (
    <section
      ref={root} aria-label="You at a glance" className="rise cut burst relative flex items-center gap-6 overflow-hidden pr-8 pl-10"
      style={{ '--rank': tierColour(rank?.name) || 'var(--color-tier)' } as CSSProperties}
    >
      <span aria-hidden="true" className="name display outlined absolute right-10 -bottom-8 text-[200px] whitespace-nowrap">
        {favourite?.[0] || 'Ready?'}
      </span>
      <div className="relative flex min-w-0 flex-1 flex-col gap-6 py-8">
        {profile && ladders.length > 1 && (
          <Tabs value={ladder} onValueChange={value => setChosen(String(value))}>
            <TabList aria-label="Role" className="-ml-4">{ladders.map(name => <Tab key={name} value={name}>{name}</Tab>)}</TabList>
          </Tabs>
        )}
        <div>
          <PageTitle>
            <span className="text-8xl">{rank?.name || (profile ? 'No rank yet' : 'Let’s meet you')}</span>
          </PageTitle>
          <p className="mt-3 max-w-[52ch] text-[15px] leading-relaxed text-text/85">
            {rank
              ? [high !== undefined && `Season high ${kRankNames[high]}`, best >= 0 && `Best ever ${kRankNames[best]}`].filter(Boolean).join(' · ') || `Your ${ladder} rank`
              : profile ? `Import your stats or set your ${ladder} rank in Setup.`
                : 'Import your ranks and hero stats from the game, or type them in. The advice then starts out knowing how you play. Everything stays on this PC.'}
          </p>
        </div>
        {games > 0 ? (
          <dl className="flex gap-10">
            <Fact label="Ranked games"><CountUp value={games} /></Fact>
            <Fact label="Win rate"><CountUp value={wins / games * 100} />%</Fact>
            <Fact label="Most played">{favourite[0]}</Fact>
          </dl>
        ) : (
          <div className="flex gap-3">
            <Button onClick={onImport}>Import my stats</Button>
            <Button look="second" onClick={onType}>Type them instead</Button>
          </div>
        )}
      </div>
      <RankDial key={ladder} value={rank?.value} name={rank?.name} high={high} />
    </section>
  );
}

export function Home({ stats, onImport, onType, onMatches }: {
  stats: Stats, onImport: () => void, onType: () => void, onMatches: () => void
}) {
  const { profile, heroes, matches, roles } = stats;
  const rates = Object.entries(profile?.career || {}).filter(([, { games }]) => games >= kFewestGames)
    .sort(([, a], [, b]) => b.games - a.games).slice(0, kMostHeroes)
    .map(([name, { games, wins }]) => ({ name, games, role: roles[name], winRate: Math.round(wins / games * 100) }))
    .sort((a, b) => b.winRate - a.winRate);
  const history = profile?.seasonRanks || {};
  const ranks = rankRows(history);
  const { strengths, toImprove } = findings(heroes.map(({ hero, seasons }) => {
    const { rows, games: played } = seasons[shownSeason(seasons)];

    return { hero, games: played, rows };
  }));
  const others = new Map(heroes.map(line => [line.hero, line.others]));

  return (
    <div className="grid grid-cols-12 gap-5">
      <div className="col-span-12"><Banner stats={stats} onImport={onImport} onType={onType} /></div>
      {profile && (
        <>
          <Card
            title="Rank through the seasons" className="col-span-7"
            note={ranks.length >= kFewestSeasons ? 'Where each season ended, and where you are now.' : undefined}
            table={ranks.length >= kFewestSeasons && <RankTable history={history} />}
          >
            {ranks.length >= kFewestSeasons ? <RankChart rows={ranks} /> : (
              <Note>
                This needs your rank in at least {kFewestSeasons} seasons, and {ranks.length || 'none'} {ranks.length === 1 ? 'is' : 'are'} saved.
                If you've been ranked in more, import your stats and answer yes to reading your ranks.
              </Note>
            )}
          </Card>
          <Card title="What stands out" className="col-span-5" note={heroes.length ? 'Your averages next to other players of your rank on the same hero.' : undefined}>
            {heroes.length ? (
              <>
                <Findings title="Strengths" look="text-good" list={strengths} others={others} empty="Nothing is 10% or more above your rank yet." />
                <Findings title="Areas to work on" look="text-bad" list={toImprove} others={others} empty="Nothing is 10% or more below your rank." />
                <p className="text-sm leading-snug text-muted">
                  Averages can't show positioning, timing or teamwork, and a different playstyle can explain a gap.
                </p>
              </>
            ) : <Note>This needs your averages. Import your stats and open the Statistics page of the heroes you play most.</Note>}
          </Card>
          <Card
            title="Win rate by hero" className="col-span-7" note={`Your most played heroes with at least ${kFewestGames} ranked games.`}
            table={rates.length > 0 && <WinRateTable rows={rates} what="Hero" />}
          >
            {rates.length ? <WinRateChart rows={rates} /> : <Note>No hero has that many games yet.</Note>}
          </Card>
        </>
      )}
      <Card title="Latest matches" className={profile ? 'col-span-5' : 'col-span-12'}>
        {matches.length ? (
          <>
            <MatchList matches={matches.slice(-kLatest)} isShort />
            <Button look="quiet" className="self-start" onClick={onMatches}>All matches</Button>
          </>
        ) : <Note>Keep Pick Advisor open while you play. Every ranked match is recorded on this PC and shows here.</Note>}
      </Card>
      <p className="rise col-span-12 text-sm text-muted">Live advice for map votes, bans, picks and swaps is still being built.</p>
    </div>
  );
}
