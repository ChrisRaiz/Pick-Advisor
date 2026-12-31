import { Backdrop } from '../../components/backdrop';
import { Card, Note } from '../../components/card';
import { CountUp } from '../../components/count-up';
import { DataTable } from '../../components/data-table';
import { PageTitle } from '../../components/page-title';
import { mapPicture } from '../../lib/art';
import type { Stats } from './load-stats';
import { MatchList } from './match-list';
import { groupMatches, timeOfDay } from './match-stats';
import type { MatchStats } from './match-stats';
import { WinRateChart, WinRateTable } from './win-rate-chart';

// Smaller groups are mostly chance
const kFewestInGroup = 5;
const kShownMatches = 10;
const kTimes: Record<string, string> = {
  Morning: 'Morning, 5 to 12', Afternoon: 'Afternoon, 12 to 17', Evening: 'Evening, 17 to 22', Night: 'Night, 22 to 5'
};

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
        <Note>
          Shows once two {plural} have {kFewestInGroup} matches each. {matches.length} ranked {matches.length === 1 ? 'match is' : 'matches are'} recorded so far.
        </Note>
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
        : <Note>Shows once your most played hero has {kFewestInGroup} matches at two times of the day.</Note>}
    </Card>
  );
}

// Shows the map of the newest match, or this one before there is any
const kFirstMap = 'Oasis';

export function Matches({ matches, roles }: Stats) {
  const count = (result: string) => matches.filter(match => match.result === result).length;

  return (
    <>
      <Backdrop src={mapPicture(matches[matches.length - 1]?.map || kFirstMap)} isDim />
      <div className="relative flex flex-col gap-7">
        <div className="flex min-h-[190px] items-end justify-between gap-6">
          <PageTitle note="Every ranked match you play with Pick Advisor open is recorded on this PC and shows here.">Matches</PageTitle>
          {matches.length > 0 && (
            <dl className="rise panel flex shrink-0 gap-9 px-7 py-4">
              {([['Won', 'victory', 'text-good'], ['Lost', 'defeat', 'text-bad'], ['Draw', 'draw', 'text-muted']] as const).map(([name, result, look]) => (
                <div key={name} className="flex flex-col-reverse text-right">
                  <dt className="text-sm text-muted">{name}</dt>
                  <dd className={`display text-5xl ${look}`}><CountUp value={count(result)} /></dd>
                </div>
              ))}
            </dl>
          )}
        </div>
        {matches.length ? (
          <div className="grid grid-cols-12 items-start gap-4">
            <Card title={`Last ${Math.min(kShownMatches, matches.length)}`} className="col-span-12" note="Eliminations, deaths and assists are for the whole match.">
              <MatchList matches={matches.slice(-kShownMatches)} roles={roles} />
            </Card>
            <Groups title="Win rate by mode" what="Mode" plural="modes" matches={matches} keyOf={match => match.mode} />
            <Groups title="Win rate by map" what="Map" plural="maps" matches={matches} keyOf={match => match.map} />
            <Groups title="Win rate by time of day" what="Time" plural="times of day" matches={matches} keyOf={match => kTimes[timeOfDay(match)]} />
            <Damage matches={matches} />
          </div>
        ) : (
          <Card title="No ranked matches yet"><Note>Keep Pick Advisor open while you play, and your first one will be here.</Note></Card>
        )}
      </div>
    </>
  );
}
