import { useState } from 'react';
import { Card } from '../../components/card';
import { DataTable } from '../../components/data-table';
import { Select } from '../../components/select';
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

export function Heroes({ heroes }: Stats) {
  const [name, setName] = useState(heroes[0]?.hero);
  const line = heroes.find(({ hero }) => hero === name);

  if (!line) {
    return (
      <Card title="No hero pages yet">
        <p className="max-w-[65ch] text-sm leading-relaxed text-muted">
          Import your stats and open the Statistics page of the heroes you play. Each one then shows here, next to
          other players of your rank.
        </p>
      </Card>
    );
  }

  const season = shownSeason(line.seasons);
  const { rows, games } = line.seasons[season];

  return (
    <div className="flex flex-col gap-4">
      <div>
        <Select label="Hero" value={name} onChange={setName} options={heroes.map(({ hero }) => ({ value: hero, label: hero }))} />
      </div>
      <div className="grid grid-cols-12 items-start gap-4">
        <Card
          title={`You next to ${line.others}`} className="col-span-7"
          note={`${name}, ${games} games in ${season === 'current' ? 'this season' : seasonLabel(season)}. Fewer deaths count as better.${
            games < kFewestGames ? ' With so few games, much of this is chance.' : ''}`}
          table={rows.length > 0 && <ComparisonTable rows={rows} others={line.others} />}
        >
          {rows.length ? <ComparisonChart rows={rows} others={line.others} />
            : <p className="text-sm text-muted">There are no averages to compare this hero with.</p>}
        </Card>
        <Card title="Season by season" className="col-span-5" note="From the game's Statistics page.">
          <Seasons {...line} />
        </Card>
      </div>
    </div>
  );
}
