import { Card, Note } from '../../components/card';
import { CountUp } from '../../components/count-up';
import { DataTable } from '../../components/data-table';
import { PageTitle } from '../../components/page-title';
import { Backdrop } from '../../components/backdrop';
import { Clip } from '../../components/clip';
import { Portrait } from '../../components/portrait';
import { RoleIcon } from '../../components/role-icon';
import { cn } from '../../lib/cn';
import { inSeasonOrder, seasonLabel } from '../profile/ranks';
import { kFewestGames, shownSeason } from './compare';
import { ComparisonChart, ComparisonTable } from './comparison-chart';
import { HeroGuide, Insights, OwnMatches } from './hero-guide';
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
    <Card
      title={`You next to ${line.others}`}
      note={`${games} games in ${season === 'current' ? 'this season' : seasonLabel(season)}. Fewer deaths count as better.${
        games < kFewestGames ? ' With so few games, much of this is chance.' : ''}`}
      table={rows.length > 0 && <ComparisonTable rows={rows} others={line.others} />}
    >
      {rows.length ? <ComparisonChart rows={rows} others={line.others} /> : <Note>There are no averages to compare this hero with.</Note>}
    </Card>
  );
}

export function Heroes({ stats: { heroes, profile, roles, matches, typical }, chosen, onChoose }: {
  stats: Stats, chosen?: string, onChoose: (hero: string) => void
}) {
  const career = profile?.career || {};
  const names = Array.from(new Set([...Object.keys(career).filter(hero => career[hero].games), ...heroes.map(({ hero }) => hero), ...matches.flatMap(match => match.heroes)]))
    .filter(hero => roles[hero]).sort((a, b) => (career[b]?.games || 0) - (career[a]?.games || 0));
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

  const role = roles[name];
  const { baseline, others } = typical[role];
  const { pick } = baseline.heroes[name] || {};
  const banned = baseline.bans?.['All Maps']?.[name];
  const tiles: [label: string, value: number, unit: string, note: string][] = [
    ...(totals?.games ? [
      ['Ranked games', totals.games, '', `${totals.wins} won`], ['Win rate', totals.wins / totals.games * 100, '%', 'Without draws']
    ] as typeof tiles : []),
    ...(pick !== undefined ? [['Pick rate', pick, '%', others]] as typeof tiles : []),
    ...(banned !== undefined ? [['Ban rate', banned, '%', others]] as typeof tiles : [])
  ];

  return (
    <>
      <Backdrop hero={name} />
      <div className="relative grid grid-cols-[264px_1fr] items-start gap-8">
        <div className="flex flex-col gap-4">
          <ul aria-label="Your heroes, most played first" className="rise panel flex flex-col p-1.5">
            {names.map(hero => (
              <li key={hero}>
                <button
                  type="button" aria-pressed={hero === name} onClick={() => onChoose(hero)}
                  className={cn(
                    'group flex w-full items-center gap-3 border-l-[3px] border-transparent p-1.5 pr-3 text-left transition-all hover:pl-3 focus-visible:-outline-offset-2',
                    hero === name ? 'border-accent bg-linear-to-r from-accent/30 to-transparent' : 'hover:bg-raised'
                  )}
                >
                  <Portrait hero={hero} role={roles[hero]} className="h-12 w-12" />
                  <span className="min-w-0 flex-1">
                    <span className="display block truncate text-xl text-text">{hero}</span>
                    <span className="mt-1 block text-[13px] text-muted tabular-nums">{career[hero]?.games ? `${career[hero].games} games` : 'No ranked games'}</span>
                  </span>
                  <RoleIcon role={roles[hero]} size={14} />
                </button>
              </li>
            ))}
          </ul>
          <Clip hero={name} className="aspect-4/5 w-full rounded-[3px] border border-line" />
        </div>
        <div key={name} className="flex min-w-0 flex-col gap-5">
          <div className="flex min-h-[270px] flex-col justify-end gap-6 pb-2">
            <PageTitle><span className="flex items-center gap-5 text-8xl"><RoleIcon role={role} size={44} />{name}</span></PageTitle>
            <dl className="flex gap-3">
              {tiles.map(([label, value, unit, note]) => (
                <div key={label} className="rise panel flex min-w-36 flex-col px-5 py-3.5">
                  <dt className="order-2 mt-1 text-sm text-text">{label}<span className="block text-[13px] text-muted">{note}</span></dt>
                  <dd className="display text-4xl text-text"><CountUp value={value} />{unit}</dd>
                </div>
              ))}
            </dl>
          </div>
          <Insights
            hero={name} role={role} others={others} baseline={baseline} totals={totals?.games ? totals : undefined} seasons={line?.seasons || {}}
            allGames={Object.values(career).reduce((sum, { games }) => sum + games, 0)}
          />
          {line ? <Averages line={line} /> : (
            <Card title="No averages yet"><Note>Import your stats and open the Statistics page of {name}. Your averages then show here, next to other players of your rank.</Note></Card>
          )}
          <HeroGuide hero={name} roles={roles} matches={matches} baseline={baseline} others={others} />
          <OwnMatches hero={name} roles={roles} matches={matches} />
          {line && <Card title="Season by season" note="From the game's Statistics page."><Seasons {...line} /></Card>}
        </div>
      </div>
    </>
  );
}
