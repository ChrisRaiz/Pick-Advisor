import { Card } from '../../components/card';
import { DataTable } from '../../components/data-table';
import { groupMatches, timeOfDay } from './match-stats';
import type { MatchStats } from './match-stats';
import type { Stats } from './load-stats';
import { WinRateChart, WinRateTable } from './win-rate-chart';

// Smaller groups are mostly chance
const kFewestInGroup = 5;
const kShownMatches = 10;
const kResults: Record<string, string> = { victory: 'Won', defeat: 'Lost', draw: 'Draw' };
const kTimes: Record<string, string> = {
  Morning: 'Morning, 5 to 12', Afternoon: 'Afternoon, 12 to 17', Evening: 'Evening, 17 to 22', Night: 'Night, 22 to 5'
};

const per10 = (value: number, minutes: number) => Math.round(value / minutes * 10).toLocaleString('en-US');

// Shown once two groups can be compared
function Groups({ title, what, plural, matches, keyOf }: {
  title: string, what: string, plural: string, matches: MatchStats[], keyOf: (match: MatchStats) => string | undefined
}) {
  const groups = groupMatches(matches, keyOf, kFewestInGroup).filter(({ winRate }) => winRate !== undefined);
  const rows = groups.map(({ name, winRate, matches: games }) => ({ name, winRate, games }));
  const isReady = groups.length > 1;

  return (
    <Card
      title={title} className="col-span-6" note={isReady ? `Groups with at least ${kFewestInGroup} recorded matches.` : undefined}
      table={isReady && <WinRateTable rows={rows} what={what} />}
    >
      {isReady ? <WinRateChart rows={rows} /> : (
        <p className="text-sm leading-relaxed text-muted">
          Shows once two {plural} have {kFewestInGroup} matches each. {matches.length} ranked {matches.length === 1 ? 'match is' : 'matches are'} recorded so far.
        </p>
      )}
    </Card>
  );
}

function Damage({ matches }: { matches: MatchStats[] }) {
  // Heroes deal very different damage, so only the one played most is compared with itself
  const [hero] = groupMatches(matches, match => match.hero, kFewestInGroup).sort((a, b) => b.matches - a.matches);
  const groups = hero ? groupMatches(matches.filter(match => match.hero === hero.name), timeOfDay, kFewestInGroup) : [];

  return (
    <Card title="Damage by time of day" className="col-span-6" note={groups.length > 1 ? `Per 10 minutes, in matches played mostly as ${hero.name}.` : undefined}>
      {groups.length > 1
        ? <DataTable head={['Time', 'Damage', 'Matches']} rows={groups.map(group => [kTimes[group.name], group.damage.toLocaleString('en-US'), group.matches])} />
        : (
          <p className="text-sm leading-relaxed text-muted">
            Shows once your most played hero has {kFewestInGroup} matches at two times of the day.
          </p>
        )}
    </Card>
  );
}

export function Matches({ matches }: Stats) {
  if (!matches.length) {
    return (
      <Card title="No ranked matches recorded yet">
        <p className="max-w-[65ch] text-sm leading-relaxed text-muted">
          Keep Pick Advisor open while you play. Every ranked match is recorded on this PC and shows here.
        </p>
      </Card>
    );
  }

  return (
    <div className="grid grid-cols-12 items-start gap-4">
      <Card title="Latest matches" className="col-span-12" note="Eliminations, deaths and assists are for the whole match, and damage is per 10 minutes.">
        <DataTable
          textColumns={4}
          head={['Map', 'Played', 'Heroes', 'Result', 'Elims', 'Deaths', 'Assists', 'Damage']}
          rows={matches.slice(-kShownMatches).reverse().map(match => [
            match.map || 'Unknown map',
            new Date(match.startedAt).toLocaleString('en-US', { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' }),
            match.heroes.join(', '), kResults[match.result], match.kills, match.deaths, match.assists, per10(match.damage, match.minutes)
          ])}
        />
      </Card>
      <Groups title="Win rate by mode" what="Mode" plural="modes" matches={matches} keyOf={match => match.mode} />
      <Groups title="Win rate by map" what="Map" plural="maps" matches={matches} keyOf={match => match.map} />
      <Groups title="Win rate by time of day" what="Time" plural="times of day" matches={matches} keyOf={match => kTimes[timeOfDay(match)]} />
      <Damage matches={matches} />
    </div>
  );
}
