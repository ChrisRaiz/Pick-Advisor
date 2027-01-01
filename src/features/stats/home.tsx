import { animate } from 'animejs';
import { useState } from 'react';
import type { ReactNode } from 'react';
import { Backdrop } from '../../components/backdrop';
import { Button } from '../../components/button';
import { Card, Note } from '../../components/card';
import { CountUp } from '../../components/count-up';
import { Heading } from '../../components/heading';
import { PageTitle } from '../../components/page-title';
import { Picture } from '../../components/picture';
import { Portrait } from '../../components/portrait';
import { RoleIcon } from '../../components/role-icon';
import { Tab, TabList, Tabs } from '../../components/tabs';
import { useAnimation } from '../../lib/animate';
import { rankEmblem } from '../../lib/art';
import { cn } from '../../lib/cn';
import { kRankNames, kRankRoles, rankNow, rankValue } from '../profile/ranks';
import { findings, findingText, rankRows, shownSeason } from './compare';
import type { Finding } from './compare';
import { HeroCards } from './hero-cards';
import type { PlayedHero } from './hero-cards';
import type { Stats } from './load-stats';
import { MatchCards } from './match-list';
import type { MatchStats } from './match-stats';
import { RankChart, RankTable } from './rank-chart';
import { RankEmblem } from './rank-emblem';
import { RankLadder } from './rank-ladder';
import { topHero } from './top-hero';
import type { TopHero } from './top-hero';

// Two points make a line, but not a history
const kFewestSeasons = 3;
const kMostHeroes = 6;
const kLatest = 4;
const kForm = 10;
// Stands in until the player has a hero of their own
const kWelcome = 'Tracer';

const Findings = ({ title, look, list, others, roles, empty }: {
  title: string, look: string, list: Finding[], others: Map<string, string>, roles: Record<string, string>, empty: string
}) => (
  <div>
    <h3 className="mb-2.5 text-[15px] font-semibold text-text">{title}</h3>
    {list.length ? (
      <ul className="flex flex-col gap-2">
        {list.map(finding => {
          const [amount, ...rest] = findingText(finding).split(' ');

          return (
            <li key={finding.hero + finding.name} className="group flex items-center gap-3.5 border border-line/60 bg-page/35 pr-3 transition hover:translate-x-1.5 hover:border-accent hover:bg-raised">
              <Portrait hero={finding.hero} role={roles[finding.hero]} className="h-14 w-14 rounded-none" />
              <span className={`display w-16 shrink-0 text-right text-3xl ${look}`}>{amount}</span>
              <span className="text-[15px] leading-snug text-text">
                {rest.join(' ')} as {finding.hero}
                <span className="block text-[13px] text-muted">than {others.get(finding.hero)}, over {finding.games} games</span>
              </span>
            </li>
          );
        })}
      </ul>
    ) : <p className="text-sm text-muted">{empty}</p>}
  </div>
);

const Tile = ({ label, value, note, children }: { label: string, value: ReactNode, note: ReactNode, children?: ReactNode }) => (
  <div className="rise panel group flex items-center gap-3 px-5 py-4">
    <div className="min-w-0 flex-1 self-start">
      <p className="text-sm text-muted">{label}</p>
      <p className="display mt-1.5 text-[28px] text-text">{value}</p>
      <p className="mt-1.5 text-[13px] text-muted">{note}</p>
    </div>
    {children}
  </div>
);

const kRing = 2 * Math.PI * 26;

function WinRing({ rate }: { rate: number }) {
  const root = useAnimation<SVGSVGElement>(() => {
    animate('.arc', { strokeDashoffset: [kRing, kRing * (1 - rate)], duration: 1100, ease: 'outExpo' });
  }, [rate]);

  return (
    <svg ref={root} width="68" height="68" viewBox="0 0 68 68" aria-hidden="true" className="shrink-0 -rotate-90 transition-transform duration-500 group-hover:rotate-0">
      <circle cx="34" cy="34" r="26" fill="none" stroke="var(--color-line)" strokeWidth="8" />
      <circle className="arc" cx="34" cy="34" r="26" fill="none" stroke="var(--color-accent)" strokeWidth="8" strokeDasharray={kRing} strokeDashoffset={kRing * (1 - rate)} />
      <path d="M2 34h12" stroke="var(--color-text)" strokeWidth="2" />
    </svg>
  );
}

const kForms: Record<string, [letter: string, look: string]> = {
  victory: ['W', 'bg-good'], defeat: ['L', 'bg-bad'], draw: ['D', 'bg-muted']
};

// The latest results, newest on the right
function Form({ matches }: { matches: MatchStats[] }) {
  const last = matches.filter(({ result }) => result).slice(-kForm);
  const won = last.filter(({ result }) => result === 'victory').length;

  return (
    <div className="rise panel px-5 py-4">
      <p className="text-sm text-muted">Recent form</p>
      {last.length ? (
        <>
          <ol className="mt-2.5 flex h-7 gap-1">
            {last.map(({ startedAt, result }) => (
              <li key={startedAt} className={cn('display grid max-w-8 flex-1 -skew-x-6 place-items-center text-lg text-page transition-transform hover:-translate-y-1.5', kForms[result][1])}>{kForms[result][0]}</li>
            ))}
          </ol>
          <p className="mt-2.5 text-[13px] text-muted">{won} won of the last {last.length} recorded</p>
        </>
      ) : <p className="mt-2 text-[13px] leading-snug text-muted">Keep the app open while you play ranked, and your results show here.</p>}
    </div>
  );
}

function Banner({ stats: { profile, roles }, favourite, onImport, onType }: {
  stats: Stats, favourite?: TopHero, onImport: () => void, onType: () => void
}) {
  const ladders = profile?.format === '6v6' ? ['Open Queue'] : kRankRoles;
  const ranked = ladders.filter(ladder => rankNow(profile, ladder))
    .sort((a, b) => rankNow(profile, b).value - rankNow(profile, a).value);
  const [chosen, setChosen] = useState<string>();
  const ladder = chosen && ladders.includes(chosen) ? chosen : ranked[0] || ladders[0];
  const rank = rankNow(profile, ladder);
  // A rank typed since the import can be above the high it read
  const read = rankValue(profile?.seasonRanks?.current?.[ladder]?.high);
  const high = read >= rank?.value ? read : undefined;

  return (
    <div className="relative flex min-h-[330px] items-end justify-between gap-8">
      <div className="flex min-w-0 flex-1 flex-col gap-5">
        {profile && ladders.length > 1 && (
          <Tabs value={ladder} onValueChange={value => setChosen(String(value))}>
            <TabList aria-label="Role" className="ml-1">
              {ladders.map(name => <Tab key={name} value={name}><RoleIcon role={name} size={14} colour="currentColor" />{name}</Tab>)}
            </TabList>
          </Tabs>
        )}
        <div className="flex items-center gap-6">
          {rank && <RankEmblem key={rank.name} rank={rank.name} />}
          <PageTitle
            note={rank ? high !== undefined && `Season high: ${kRankNames[high]}`
              : profile ? `Import your stats or set your ${ladder} rank in Setup.`
                : 'Import your ranks and hero stats from the game, or type them in. The advice then starts out knowing how you play. Everything stays on this PC.'}
          >
            <span className="text-8xl">{rank?.name || (profile ? 'No rank yet' : 'How do you play?')}</span>
          </PageTitle>
        </div>
        {rank && <RankLadder key={ladder} value={rank.value} high={high} />}
        {(!profile || !favourite) && (
          <div className="rise flex gap-3">
            <Button onClick={onImport}>Import my stats</Button>
            <Button look="second" onClick={onType}>Type them instead</Button>
          </div>
        )}
      </div>
      {favourite && (
        <div className="rise shrink-0 border-r-4 border-accent bg-linear-to-l from-page/85 to-transparent py-3 pr-4 pl-20 text-right [text-shadow:0_2px_10px_#000c]">
          <p className="text-sm text-text">{favourite.isThisSeason ? 'Your most played this season' : 'Your most played hero'}</p>
          <p className="display mt-1 flex items-center justify-end gap-3 text-5xl text-text"><RoleIcon role={roles[favourite.name]} size={26} />{favourite.name}</p>
        </div>
      )}
    </div>
  );
}

export function Home({ stats, onImport, onType, onMatches, onHero }: {
  stats: Stats, onImport: () => void, onType: () => void, onMatches: () => void, onHero: (hero: string) => void
}) {
  const { profile, heroes, matches, roles } = stats;
  const played: PlayedHero[] = Object.entries(profile?.career || {}).filter(([, { games }]) => games)
    .sort(([, a], [, b]) => b.games - a.games)
    .map(([name, { games, wins }]) => ({ name, games, role: roles[name], winRate: Math.round(wins / games * 100) }));
  const favourite = topHero(profile);
  const games = played.reduce((sum, hero) => sum + hero.games, 0);
  const wins = played.reduce((sum, { name }) => sum + profile.career[name].wins, 0);
  const history = profile?.seasonRanks || {};
  const ranks = rankRows(history);
  const best = Math.max(-1, ...Object.values(history).flatMap(season => Object.values(season)
    .flatMap(({ final, high }) => [rankValue(final) ?? -1, rankValue(high) ?? -1])));
  const { strengths, toImprove } = findings(heroes.map(({ hero, seasons }) => {
    const { rows, games: count } = seasons[shownSeason(seasons)];

    return { hero, games: count, rows };
  }));
  const others = new Map(heroes.map(line => [line.hero, line.others]));

  return (
    <>
      <Backdrop hero={favourite?.name || kWelcome} />
      <div className="relative flex flex-col gap-7">
        <Banner stats={stats} favourite={favourite} onImport={onImport} onType={onType} />
        {games > 0 && (
          <div className="grid grid-cols-4 gap-4">
            <Tile label="Win rate" value={<span className="text-4xl"><CountUp value={wins / games * 100} />%</span>} note="Without draws"><WinRing rate={wins / games} /></Tile>
            <Tile
              label="Ranked games" value={<span className="text-4xl"><CountUp value={games} /></span>}
              note={(
                <>
                  <span aria-hidden="true" className="mb-1.5 flex h-1.5 gap-0.5">
                    <span className="bg-good" style={{ width: `${wins / games * 100}%` }} /><span className="flex-1 bg-bad" />
                  </span>
                  {wins.toLocaleString('en-US')} won, {(games - wins).toLocaleString('en-US')} lost
                </>
              )}
            />
            <Tile label="Best rank" value={kRankNames[best] || '–'} note={best < 0 ? 'No ranks imported yet' : `Over ${ranks.length} ${ranks.length === 1 ? 'season' : 'seasons'}`}>
              {best >= 0 && <Picture src={rankEmblem(kRankNames[best])} className="h-14 shrink-0 transition-transform duration-300 group-hover:scale-125 group-hover:-rotate-6" />}
            </Tile>
            <Form matches={matches} />
          </div>
        )}
        {played.length > 0 && (
          <section aria-label="Your heroes" className="flex flex-col gap-4">
            <Heading action={<Button look="quiet" onClick={() => onHero(played[0].name)}>All heroes</Button>}>Your heroes</Heading>
            <HeroCards heroes={played.slice(0, kMostHeroes)} onOpen={onHero} />
          </section>
        )}
        {matches.length > 0 && (
          <section aria-label="Latest matches" className="flex flex-col gap-4">
            <Heading action={<Button look="quiet" onClick={onMatches}>All matches</Button>}>Latest matches</Heading>
            <MatchCards matches={matches.slice(-kLatest)} roles={roles} />
          </section>
        )}
        {profile && (
          <div className="grid grid-cols-12 gap-4">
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
                  <Findings title="Strengths" look="text-good" list={strengths} others={others} roles={roles} empty="Nothing is 10% or more above your rank yet." />
                  <Findings title="Areas to work on" look="text-bad" list={toImprove} others={others} roles={roles} empty="Nothing is 10% or more below your rank." />
                  <p className="text-sm leading-snug text-muted">
                    Averages can't show positioning, timing or teamwork, and a different playstyle can explain a gap.
                  </p>
                </>
              ) : <Note>This needs your averages. Import your stats and open the Statistics page of the heroes you play most.</Note>}
            </Card>
          </div>
        )}
        <p className="rise text-sm text-muted">Live advice for map votes, bans, picks and swaps is still being built.</p>
      </div>
    </>
  );
}
