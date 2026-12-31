import { useState } from 'react';
import { Card, Note } from '../../components/card';
import { CountUp } from '../../components/count-up';
import { DataTable } from '../../components/data-table';
import { PageTitle } from '../../components/page-title';
import { kRoleColours, RoleIcon } from '../../components/role-icon';
import { cn } from '../../lib/cn';
import { inSeasonOrder, seasonLabel } from '../profile/ranks';
import { kFewestGames, shownSeason } from './compare';
import { ComparisonChart, ComparisonTable } from './comparison-chart';
import type { HeroLine, HeroSeason, Stats } from './load-stats';

const kShown = ['Eliminations', 'Deaths', 'Assists', 'Final Blows', 'Hero Damage Done', 'Healing Done', 'Damage Mitigated'];
const kPercentages = ['Weapon Accuracy', 'Critical Hit Accuracy'];

const winRate = ({ won, lost }: HeroSeason) => won + lost ? `${Math.round(won / (won + lost) * 100)}%` : '–';

function Seasons({ seasons }: HeroLine) {
  const names = Object.keys(seasons).sort(inSeasonOrder).reverse();
  const value = (season: string, stat: string) => seasons[season].averages[stat]?.toLocaleString('en-US');
  const isRead = (stat: string) => names.some(season => stat in seasons[season].averages);

  return (
    <DataTable
      head={['Per 10 minutes', ...names.map(seasonLabel)]}
      rows={[
        ['Games', ...names.map(season => seasons[season].games)],
        ['Win rate', ...names.map(season => winRate(seasons[season]))],
        ...kShown.filter(isRead).map(stat => [stat, ...names.map(season => value(season, stat))]),
        ...kPercentages.filter(isRead).map(stat => [stat, ...names.map(season => value(season, stat) && `${value(season, stat)}%`)])
      ]}
    />
  );
}

function Averages({ line }: { line: HeroLine }) {
  const season = shownSeason(line.seasons);
  const { rows, games } = line.seasons[season];

  return (
    <>
      <Card
        title={`You next to ${line.others}`}
        note={`${games} games in ${season === 'current' ? 'this season' : seasonLabel(season)}. Fewer deaths count as better.${
          games < kFewestGames ? ' With so few games, much of this is chance.' : ''}`}
        table={rows.length > 0 && <ComparisonTable rows={rows} others={line.others} />}
      >
        {rows.length ? <ComparisonChart rows={rows} others={line.others} /> : <Note>There are no averages to compare this hero with.</Note>}
      </Card>
      <Card title="Season by season" note="From the game's Statistics page."><Seasons {...line} /></Card>
    </>
  );
}

export function Heroes({ heroes, profile, roles }: Stats) {
  const career = profile?.career || {};
  const names = Array.from(new Set([...Object.keys(career).filter(hero => career[hero].games), ...heroes.map(({ hero }) => hero)]))
    .sort((a, b) => (career[b]?.games || 0) - (career[a]?.games || 0));
  const [chosen, setChosen] = useState(names[0]);
  // The hero can be gone after an import
  const name = names.includes(chosen) ? chosen : names[0];
  const totals = career[name];
  const line = heroes.find(({ hero }) => hero === name);

  if (!name) {
    return (
      <div className="flex flex-col gap-6">
        <PageTitle>Heroes</PageTitle>
        <Card title="No heroes yet"><Note>Import your stats, or type them in, and every hero you play gets a page here.</Note></Card>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-6">
      <PageTitle note="Your ranked games, most played first.">Heroes</PageTitle>
      <div className="grid grid-cols-[270px_1fr] items-start gap-6">
        <ul className="rise flex flex-col gap-1.5">
          {names.map(hero => (
            <li key={hero}>
              <button
                type="button" aria-pressed={hero === name} onClick={() => setChosen(hero)}
                className={cn('relative flex w-full items-center gap-3 overflow-hidden py-2.5 pr-4 pl-5 text-left transition-colors focus-visible:-outline-offset-2', hero === name ? 'bg-raised' : 'hover:bg-panel')}
              >
                {hero === name && <span className="absolute inset-y-0 -left-1.5 w-3 -skew-x-12" style={{ backgroundColor: kRoleColours[roles[hero]] }} />}
                <RoleIcon role={roles[hero]} />
                <span className="display min-w-0 flex-1 truncate text-xl text-text">{hero}</span>
                <span className="text-sm text-muted tabular-nums">{career[hero]?.games || '–'}</span>
              </button>
            </li>
          ))}
        </ul>
        <div key={name} className="flex min-w-0 flex-col gap-5">
          <section
            aria-label={name} className="rise cut relative overflow-hidden px-8 py-7"
            style={{ background: `linear-gradient(105deg, color-mix(in srgb, ${kRoleColours[roles[name]]} 62%, #0a0d1b), color-mix(in srgb, ${kRoleColours[roles[name]]} 16%, #13172c) 75%)` }}
          >
            <span aria-hidden="true" className="display absolute -right-4 -bottom-6 text-[190px] whitespace-nowrap text-text/8">{name}</span>
            <h2 className="display relative flex items-center gap-4 text-7xl text-text">{name}</h2>
            <dl className="relative mt-6 flex gap-10">
              {totals && ([['Ranked games', totals.games, ''], ['Won', totals.wins, ''], ['Win rate', totals.wins / totals.games * 100, '%']] as const).map(([label, value, unit]) => (
                <div key={label} className="flex flex-col-reverse">
                  <dt className="text-sm text-text/85">{label}</dt>
                  <dd className="display text-4xl text-text"><CountUp value={value} />{unit}</dd>
                </div>
              ))}
            </dl>
          </section>
          {line ? <Averages line={line} /> : (
            <Card title="No averages yet"><Note>Import your stats and open the Statistics page of {name}. Your averages then show here, next to other players of your rank.</Note></Card>
          )}
        </div>
      </div>
    </div>
  );
}
