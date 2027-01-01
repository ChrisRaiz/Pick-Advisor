import { useEffect, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { Backdrop } from '../../components/backdrop';
import { Card, Note } from '../../components/card';
import { PageTitle } from '../../components/page-title';
import { Picture } from '../../components/picture';
import { Portrait } from '../../components/portrait';
import { RoleIcon } from '../../components/role-icon';
import { mapPicture } from '../../lib/art';
import { cn } from '../../lib/cn';
import { loadMatches, matchesChange } from '../match-log/match-store';
import { isScreenReadingOn } from '../match-screens/screen-settings';
import { loadProfile } from '../profile/profile';
import { banAdvice, mapAdvice, swapAdvice } from './advise';
import type { Pick } from './advise';
import { loadAdvisor } from './advisor';
import type { Advisor } from './advisor';
import { named } from './live-match';
import type { LiveMatch } from './live-match';

const kTeam = 5;
const kBans = 5;
const kOwnPicks = 3;
const kNewPicks = 2;
// The time left changes what a swap is worth, so the advice is worked out again this often
const kEveryMs = 10000;
const kFactors: Record<string, string> = {
  hero: 'Hero at your rank', teams: 'Heroes of both teams', map: 'Map', matchups: 'Matchups', synergies: 'Teamwork',
  yourOverall: 'Your results overall', yourHero: 'Your results on this hero', yourMode: 'You in this mode', yourMap: 'You on this map',
  yourMatchups: 'You against these enemies', newHero: 'Experience on this hero'
};

const percent = (value: number) => `${Math.round(value)}%`;
const signed = (value: number) => `${value > 0 ? '+' : value < 0 ? '−' : ''}${Math.abs(value).toFixed(1)}`;

const Early = () => (
  <Note>An early version. The percentages are estimates and haven't been checked against enough matches yet, so treat them as a second opinion.</Note>
);

function useAdvisor(live: LiveMatch) {
  const [advisor, setAdvisor] = useState<Advisor>();
  const [error, setError] = useState('');
  // The matches the advice was prepared with
  const learned = useRef<string | null | undefined>(undefined);

  // Again after each match, to learn from it
  useEffect(() => {
    const change = matchesChange();

    if (change === learned.current) {
      return;
    }

    loadMatches().then(matches => loadAdvisor(loadProfile(), matches, Date.now())).then(next => {
      learned.current = change;
      setAdvisor(next);
    }, e => {
      console.error('Could not prepare the advice:', e);
      setError(String(e?.message || e));
    });
  }, [live.startedAt, live.stage]);

  return { advisor, error };
}

const Row = ({ hero, role, text, children }: { hero: string, role?: string, text: string, children: ReactNode }) => (
  <li className="group flex items-center gap-4 border-b border-line/50 py-2.5 last:border-0">
    <Portrait hero={hero} role={role} className="h-12 w-12" />
    <div className="min-w-0 flex-1">
      <p className="display flex items-center gap-2 text-2xl text-text">{hero}<RoleIcon role={role} size={14} /></p>
      <p className="mt-0.5 text-sm text-muted">{text}</p>
    </div>
    {children}
  </li>
);

function Waiting({ isOver, hasHeroes }: { isOver: boolean, hasHeroes: boolean }) {
  return (
    <>
      <PageTitle note={isOver ? 'The next advice comes with the next map vote.' : 'This page fills itself in while you play. Keep it open on a second screen.'}>
        {isOver ? 'Match over' : 'Waiting for a match'}
      </PageTitle>
      <div className="grid grid-cols-3 gap-5">
        <Card title="Map vote"><Note>The maps on offer, ordered by how well the heroes you play do on each.</Note></Card>
        <Card title="Bans"><Note>The enemy heroes that hurt yours most, with those that others usually ban anyway further down.</Note></Card>
        <Card title="In the match"><Note>Whether to stay on your hero or swap, what a swap costs, and which perks to take.</Note></Card>
      </div>
      {!hasHeroes && <Note>Import your stats or tick the heroes you play in Setup first, or there is nothing to base map and ban advice on.</Note>}
      {!isScreenReadingOn() && <Note>Screen reading is off in Settings, so the map vote and bans can't be seen.</Note>}
      <Early />
    </>
  );
}

function Vote({ live, advisor }: { live: LiveMatch, advisor: Advisor }) {
  const context = advisor.contextOf(live);
  const maps = mapAdvice(live.mapOptions, context, advisor.modes);
  const bans = banAdvice(live.mapOptions, context, advisor.modes).slice(0, kBans);

  return (
    <>
      <PageTitle note={maps.length ? 'Ordered by how well the heroes you play usually do there.' : 'Import your stats or tick your heroes in Setup to see which map suits you.'}>Map vote</PageTitle>
      <ol className="grid grid-cols-3 gap-5">
        {(maps.length ? maps : live.mapOptions.map(map => ({ map, mode: advisor.modes[map], chance: undefined, hero: '', heroChance: 0 }))).map(({ map, mode, chance, hero, heroChance }, i) => (
          <li key={map} className={cn('rise relative h-56 overflow-hidden rounded-[3px] border', chance && i === 0 ? 'border-accent' : 'border-line')}>
            <Picture src={mapPicture(map)} className="absolute inset-0 h-full w-full object-cover" />
            <span aria-hidden="true" className="absolute inset-0 bg-linear-to-t from-page via-page/50 to-transparent" />
            <div className="absolute inset-x-5 bottom-4">
              {chance && i === 0 && <p className="display mb-2 inline-block -skew-x-6 bg-accent px-2.5 py-1 text-lg text-on-accent">Best for you</p>}
              <div className="flex items-end justify-between gap-3">
                <div className="min-w-0">
                  <p className="display truncate pr-1 text-3xl text-text">{map}</p>
                  <p className="mt-1 text-sm text-text/90">{mode}{hero && ` · ${hero} ${percent(heroChance)}`}</p>
                </div>
                {chance && <p className="display text-4xl text-accent tabular-nums">{percent(chance)}</p>}
              </div>
            </div>
          </li>
        ))}
      </ol>
      {live.bans.length > 0 && <Team title="Banned" heroes={live.bans} roles={advisor.roles} />}
      {bans.length > 0 && !live.bans.length && (
        <Card title="Who to ban" note="Ordered by how much they hurt the heroes you play, how often you'd face them, and how rarely others ban them.">
          <ol>
            {bans.map(({ hero, harm, faced }) => (
              <Row key={hero} hero={hero} role={advisor.roles[hero]} text={`In ${percent(faced * 100)} of enemy teams at your rank`}>
                <p className="text-right text-sm text-muted"><span className="display block text-2xl text-bad tabular-nums">−{harm.toFixed(1)}%</span>when you face them</p>
              </Row>
            ))}
          </ol>
        </Card>
      )}
      <Early />
    </>
  );
}

const Team = ({ title, heroes, roles, size = 0 }: { title: string, heroes: string[], roles: Record<string, string>, size?: number }) => (
  <section aria-label={title} className="panel flex items-center gap-4 px-5 py-3">
    <h2 className="w-28 shrink-0 text-sm text-muted">{title}</h2>
    <ul className="flex flex-wrap gap-2">
      {heroes.map((hero, i) => <li key={i} title={hero} className="group"><Portrait hero={hero} role={roles[hero]} className="h-11 w-11" /><span className="sr-only">{hero}</span></li>)}
      {Array.from({ length: Math.max(0, size - heroes.length) }, (_, i) => <li key={`?${i}`} className="display grid h-11 w-11 place-items-center rounded-sm border border-dashed border-line text-xl text-muted"><span aria-hidden="true">?</span><span className="sr-only">Not seen yet</span></li>)}
    </ul>
  </section>
);

function Breakdown({ pick }: { pick: Pick }) {
  const widest = Math.max(1, ...pick.breakdown.map(({ points }) => Math.abs(points)));

  return (
    <dl className="grid grid-cols-[auto_1fr_auto] items-center gap-x-4 gap-y-2 text-sm">
      {pick.breakdown.filter(({ points }) => Math.abs(points) >= 0.05).map(({ factor, points }) => (
        <div key={factor} className="contents">
          <dt className="text-muted">{kFactors[factor]}</dt>
          <dd aria-hidden="true" className="relative h-2">
            <span className={cn('absolute inset-y-0', points > 0 ? 'left-1/2 bg-good' : 'right-1/2 bg-bad')} style={{ width: `${Math.abs(points) / widest * 50}%` }} />
            <span className="absolute -inset-y-1 left-1/2 w-px bg-muted" />
          </dd>
          <dd className="text-right font-semibold text-text tabular-nums">{signed(points)}</dd>
        </div>
      ))}
    </dl>
  );
}

function Playing({ live, advisor }: { live: LiveMatch, advisor: Advisor }) {
  const { roles, modes } = advisor;
  const { current, swaps, isOverSwapping } = swapAdvice(live, advisor.contextOf(live), modes, Date.now() - live.startedAt);
  const own = swaps.filter(({ isNew }) => !isNew);
  const fresh = swaps.filter(({ isNew }) => isNew);
  const best = own.find(({ suggest }) => suggest);
  const perks = advisor.perksOf(live);
  const row = (swap: typeof swaps[number]) => (
    <Row key={swap.hero} hero={swap.hero} role={roles[swap.hero]} text={swap.reasons.join(' · ') || 'Nothing stands out'}>
      <p className="text-right text-sm text-muted">
        <span className={cn('display block text-2xl tabular-nums', swap.suggest && !swap.isNew ? 'text-good' : 'text-text')}>{percent(swap.chance)}</span>
        {signed(swap.net)} after the cost of a swap
      </p>
    </Row>
  );

  return (
    <>
      <PageTitle note={[modes[live.map], `${live.enemies.length} of ${kTeam} enemies seen`].filter(Boolean).join(' · ')}>{live.map || 'In a match'}</PageTitle>
      <div className="grid grid-cols-2 gap-5">
        <Team title="Your team" heroes={[current?.hero, ...live.allies].filter(Boolean)} roles={roles} size={kTeam} />
        <Team title="Enemies" heroes={live.enemies} roles={roles} size={kTeam} />
      </div>
      {current ? (
        <div className="grid grid-cols-[5fr_7fr] items-start gap-5">
          <Card title={`You on ${current.hero}`} note="What adds to your chance of winning, and what takes away from it, in percentage points from an even 50%.">
            <p className="flex items-baseline gap-3">
              <span className="display text-6xl text-accent tabular-nums">{percent(current.chance)}</span>
              <span className="text-sm text-muted">likely between {percent(Math.max(1, current.chance - current.margin))} and {percent(Math.min(99, current.chance + current.margin))}</span>
            </p>
            <Breakdown pick={current} />
          </Card>
          <div className="flex flex-col gap-5">
            <Card title={best ? `Swap to ${best.hero}` : `Stay on ${current.hero}`} note={best ? 'Worth it even after losing your ultimate charge and perks.' : 'No hero you play gains enough to make up for the ultimate charge and perks you would lose.'}>
              {isOverSwapping && <p className="text-[15px] text-bad">You've swapped often this match. Each swap costs charge and perks, so staying put may help more.</p>}
              <ol>{own.slice(0, kOwnPicks).map(row)}</ol>
              {fresh.length > 0 && (
                <div>
                  <h3 className="text-sm font-semibold text-text">Strong here, but new to you</h3>
                  <ol>{fresh.slice(0, kNewPicks).map(row)}</ol>
                </div>
              )}
            </Card>
            {perks.length > 0 && (
              <Card title="Perks" note="From our own notes on each perk, since there are no win rates for them yet.">
                <ul className="flex flex-col gap-3">
                  {perks.map(({ perk, level, effect }) => (
                    <li key={perk}><p className="font-semibold text-text">{perk} <span className="font-normal text-muted">{level}</span></p><p className="mt-0.5 text-sm text-muted">{effect}</p></li>
                  ))}
                </ul>
              </Card>
            )}
          </div>
        </div>
      ) : <Note>The game tells the app your hero about half a minute into the match. Advice shows then.</Note>}
      <Early />
    </>
  );
}

export function LivePage({ live }: { live: LiveMatch }) {
  const { advisor, error } = useAdvisor(live);
  const [, setTick] = useState(0);

  useEffect(() => {
    if (live.stage !== 'playing') {
      return undefined;
    }

    const timer = window.setInterval(() => setTick(tick => tick + 1), kEveryMs);

    return () => window.clearInterval(timer);
  }, [live.stage]);

  if (error) {
    return <p role="alert">The advice could not be prepared: {error}. Please restart the app.</p>;
  }
  if (!advisor) {
    return <PageTitle>Live advice</PageTitle>;
  }

  const match = named(live, advisor.heroes);

  return (
    <>
      <Backdrop map={match.map || match.mapOptions[0] || 'Ilios'} isDim />
      <div className="relative flex flex-col gap-5">
        {match.stage === 'vote' ? <Vote live={match} advisor={advisor} />
          : match.stage === 'playing' ? <Playing live={match} advisor={advisor} />
            : <Waiting isOver={match.stage === 'over'} hasHeroes={advisor.hasHeroes} />}
      </div>
    </>
  );
}
