import { useState } from 'react';
import { Button } from '../../components/button';
import { Card } from '../../components/card';
import { DataTable } from '../../components/data-table';
import { PageTitle } from '../../components/page-title';
import type { MatchRecord } from '../../features/match-log/match-log';
import { saveMatch } from '../../features/match-log/match-store';
import { heroMinutes } from '../../features/profile/play-time';
import { matchStats } from '../../features/stats/match-stats';

const kHead = ['Map', 'Result', 'Ended', 'Heroes', 'Elims', 'Deaths', 'Assists', 'Damage', 'Healing', 'Mitigated'];

// Everything that was read from each match, in the words of the game so it can be compared
export function MatchTable({ matches, heroes, chosen, onChoose }: {
  matches: MatchRecord[], heroes: string[],
  // With a box to leave each one out
  chosen?: Set<number>, onChoose?: (startedAt: number) => void
}) {
  return (
    <DataTable
      textColumns={chosen ? 5 : 4} head={chosen ? ['Save', ...kHead] : kHead}
      rows={matches.flatMap(match => matchStats([match], heroes, {}).map(stats => {
        const score = match.entries.find(({ name }) => name === 'final_score')?.value;
        const cells = [
          stats.map, `${stats.result[0].toUpperCase()}${stats.result.slice(1)} ${score.join('-')}`,
          new Date(match.endedAt).toLocaleString('en-US', { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' }),
          Object.entries(heroMinutes(match, heroes)).map(([hero, minutes]) => `${hero} ${Math.round(minutes)} min`).join(', '),
          stats.kills, stats.deaths, stats.assists, ...[stats.damage, stats.healing, stats.mitigation].map(value => value?.toLocaleString('en-US'))
        ];

        return chosen ? [
          <input
            type="checkbox" className="h-5 w-5 accent-accent" aria-label={`Save ${cells.slice(0, 3).join(', ')}`}
            checked={chosen.has(match.startedAt)} onChange={() => onChoose(match.startedAt)}
          />, ...cells
        ] : cells;
      }))}
    />
  );
}

// What each hero's page in the match reports showed
function HeroStatsTable({ matches, heroes }: { matches: MatchRecord[], heroes: string[] }) {
  return (
    <DataTable
      textColumns={3} head={['Map', 'Hero', 'Stats']}
      rows={matchStats(matches, heroes, {}).flatMap(({ map, heroStats }) => Object.entries(heroStats || {}).map(([hero, { stats }]) =>
        [map, hero, Object.entries(stats).map(([name, value]) => `${name} ${value}`).join(', ')]))}
    />
  );
}

// Nothing is kept until the player saves
export function MatchCheck({ matches, heroes, onClosed }: { matches: MatchRecord[], heroes: string[], onClosed: () => void }) {
  const [chosen, setChosen] = useState(() => new Set(matches.map(({ startedAt }) => startedAt)));
  const [error, setError] = useState('');
  const choose = (startedAt: number) => {
    const next = new Set(chosen);

    if (!next.delete(startedAt)) {
      next.add(startedAt);
    }

    setChosen(next);
  };
  const save = async () => {
    try {
      await Promise.all(matches.filter(({ startedAt }) => chosen.has(startedAt)).map(saveMatch));
      onClosed();
    } catch (e) {
      setError(`Could not save: ${e?.message || e}`);
    }
  };

  return (
    <div className="flex flex-col gap-6">
      <PageTitle note="Compare them with the game, and untick any match that looks wrong. Nothing is used until you save.">Check your matches</PageTitle>
      <Card title={`${matches.length} ranked ${matches.length === 1 ? 'match' : 'matches'}`} note="A dash means it couldn't be read, or you skipped it.">
        <MatchTable matches={matches} heroes={heroes} chosen={chosen} onChoose={choose} />
        <div className="flex items-center gap-3">
          <Button disabled={!chosen.size} onClick={save}>{`Save ${chosen.size} ${chosen.size === 1 ? 'match' : 'matches'}`}</Button>
          <Button look="second" onClick={onClosed}>Discard all</Button>
          <p role="alert" className="text-[15px] font-semibold text-bad">{error}</p>
        </div>
      </Card>
      {matches.some(({ entries }) => entries.some(({ value }) => value?.hero_stats)) && (
        <Card title="Your stats on each hero" note="From each hero's page in Personal. These are shown on your Heroes page, and don't change the advice.">
          <HeroStatsTable matches={matches} heroes={heroes} />
        </Card>
      )}
    </div>
  );
}
