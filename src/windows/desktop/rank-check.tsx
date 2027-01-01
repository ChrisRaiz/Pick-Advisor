import { useState } from 'react';
import { Picture } from '../../components/picture';
import { DataTable } from '../../components/data-table';
import { rankText, sameEmblem } from '../../features/career-import/emblems';
import type { Emblem, SeasonEmblems } from '../../features/career-import/emblems';
import { inSeasonOrder, kRankNames, kRankRoles, kTiers, mergeRanks, seasonLabel } from '../../features/profile/ranks';
import type { RankHistory } from '../../features/profile/ranks';
import { rankEmblem } from '../../lib/art';

const kColumns = ['final', 'high'] as const;

interface Place {
  season: string;
  role: string;
  column: typeof kColumns[number];
  emblem: Emblem;
}

const placesIn = (read: Record<string, SeasonEmblems>): Place[] => Object.keys(read).flatMap(season =>
  Object.keys(read[season]).flatMap(role => kColumns.filter(column => read[season][role][column])
    .map(column => ({ season, role, column, emblem: read[season][role][column] }))));

export function withRank(history: RankHistory, { season, role, column }: Omit<Place, 'emblem'>, rank: string | undefined): RankHistory {
  return { ...history, [season]: { ...history[season], [role]: { ...history[season]?.[role], [column]: rank } } };
}

// The saved ranks with the ones just read in their place
export function ranksToCheck(read: Record<string, SeasonEmblems>, saved?: RankHistory): RankHistory {
  return mergeRanks(saved, placesIn(read).reduce<RankHistory>((all, place) => withRank(all, place, rankText(place.emblem)), {}));
}

// Every rank, for the player to correct
export function RankCheck({ read, ranks, onChange }: {
  read: Record<string, SeasonEmblems>, ranks: RankHistory, onChange: (ranks: RankHistory) => void
}) {
  const [names, setNames] = useState<Record<number, string>>({});
  // An emblem that looks like none the app knows is named once for all places it's in
  const groups: Place[][] = [];

  placesIn(read).filter(({ emblem }) => !rankText(emblem)).forEach(place => {
    const group = groups.find(([first]) => sameEmblem(first.emblem.colour, place.emblem.colour));

    if (group) {
      group.push(place);
    } else {
      groups.push([place]);
    }
  });

  return (
    <div className="flex flex-col gap-4">
      {groups.length > 0 && (
        <div className="flex flex-col gap-3 border border-accent p-4">
          <p className="text-[15px] leading-relaxed">
            The app doesn't know these emblems. Name each one once, and every rank with it is filled in. Ranks without a name aren't saved.
          </p>
          <div className="flex flex-wrap gap-6">
            {groups.map(([first, ...others], i) => (
              <label key={i} className="flex items-center gap-3 text-sm">
                <span className="h-6 w-6 rotate-45" style={{ backgroundColor: `rgb(${first.emblem.colour})` }} />
                {first.role}, {seasonLabel(first.season)}
                <select
                  className="field" value={names[i] || ''}
                  onChange={({ target: { value } }) => {
                    setNames({ ...names, [i]: value });
                    onChange([first, ...others].reduce((all, place) =>
                      withRank(all, place, value && `${value} ${place.emblem.division}`), ranks));
                  }}
                >
                  <option value="">Choose its name</option>
                  {kTiers.map(tier => <option key={tier}>{tier}</option>)}
                </select>
              </label>
            ))}
          </div>
        </div>
      )}
      <DataTable
        textColumns={7}
        head={['Season', ...kRankRoles.flatMap(role => [role, `${role} high`])]}
        rows={Object.keys(ranks).sort(inSeasonOrder).reverse().map(season => [<span key={season} className="whitespace-nowrap">{seasonLabel(season)}</span>, ...kRankRoles.flatMap(role => kColumns.map(column => {
          const rank = ranks[season][role]?.[column];
          const emblem = read[season]?.[role]?.[column];

          return (
            <span key={column} className="flex items-center gap-1.5">
              <span className="w-6 shrink-0">{rank && <Picture src={rankEmblem(rank)} className="mx-auto max-h-6" />}</span>
              <select
                className="field w-full min-w-0" value={rank || ''}
                aria-label={`${role} ${column === 'high' ? 'season high' : 'rank'}, ${seasonLabel(season)}`}
                onChange={({ target: { value } }) => onChange(withRank(ranks, { season, role, column }, value))}
              >
                <option value="">{emblem && !rankText(emblem) ? `? ${emblem.division}` : 'Not ranked'}</option>
                {[...kRankNames].reverse().map(name => <option key={name}>{name}</option>)}
              </select>
            </span>
          );
        }))])}
      />
    </div>
  );
}
