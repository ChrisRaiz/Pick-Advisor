import type { ReactNode } from 'react';
import { Card, Note } from '../../components/card';
import { Picture } from '../../components/picture';
import { Portrait } from '../../components/portrait';
import { mapPicture } from '../../lib/art';
import { cn } from '../../lib/cn';
import type { Baseline } from '../advice/predict';
import { edgesOn, findInsights, matchesOn, recordOf, reportAverages } from './hero-insights';
import type { Edge } from './hero-insights';
import { MatchList } from './match-list';
import type { MatchStats } from './match-stats';

const kShownMatches = 5;
// Fewer match reports say too little
const kFewestReports = 3;

const signed = (points: number) => `${points > 0 ? '+' : ''}${points.toFixed(1)}`;
const look = (isGood: boolean | undefined) => isGood === undefined ? 'text-text' : isGood ? 'text-good' : 'text-bad';

export function Insights(facts: Parameters<typeof findInsights>[0]) {
  const found = findInsights(facts);

  return found.length ? (
    <Card title="What stands out">
      <ul className="grid grid-cols-2 gap-2.5">
        {found.map(({ amount, text, detail, isGood }) => (
          <li key={text} className="flex items-center gap-4 border border-line/60 bg-page/35 py-3 pr-4 pl-3 transition hover:border-accent hover:bg-raised">
            <span className={cn('display w-[72px] shrink-0 text-right text-[32px]', look(isGood))}>{amount}</span>
            <span className="text-[15px] leading-snug text-text">{text}<span className="mt-0.5 block text-[13px] text-muted">{detail}</span></span>
          </li>
        ))}
      </ul>
    </Card>
  ) : null;
}

interface Props {
  hero: string;
  roles: Record<string, string>;
  matches: MatchStats[];
}

const Group = ({ title, edges, children }: { title: string, edges: Edge[], children: (edge: Edge) => ReactNode }) => (
  <div className="min-w-0">
    <h3 className="mb-2.5 text-[15px] font-semibold text-text">{title}</h3>
    {edges.length ? <ul className="flex flex-col gap-2">{edges.map(edge => <li key={edge.name}>{children(edge)}</li>)}</ul>
      : <p className="text-sm text-muted">Nothing changes the odds by a point or more.</p>}
  </div>
);

const Points = ({ points }: Pick<Edge, 'points'>) =>
  <span className={cn('display relative text-[26px] tabular-nums', look(points > 0))}>{signed(points)}</span>;

// Where and with whom players of the same rank do better on this hero, which the advice uses too
export function HeroGuide({ hero, roles, matches, baseline, others }: Props & { baseline: Baseline, others: string }) {
  const { maps, enemies, partners } = edgesOn(baseline, hero, Object.keys(roles));
  const map = ({ name, points }: Edge) => {
    const { won, lost } = recordOf(matches, hero, name);

    return (
      <div className="group relative flex h-16 items-center justify-between overflow-hidden border border-line/60 bg-raised px-4">
        <Picture src={mapPicture(name)} className="absolute inset-0 h-full w-full object-cover transition-transform duration-500 group-hover:scale-108" />
        <span aria-hidden="true" className="absolute inset-0 bg-linear-to-r from-page/85 via-page/55 to-page/90" />
        <span className="relative min-w-0">
          <span className="display block truncate text-xl text-text">{name}</span>
          {won + lost > 0 && <span className="text-[13px] text-text/80">You: {won} won, {lost} lost</span>}
        </span>
        <Points points={points} />
      </div>
    );
  };
  const other = ({ name, points }: Edge) => (
    <div className="flex items-center gap-3 border border-line/60 bg-page/35 pr-3 transition hover:border-accent hover:bg-raised">
      <Portrait hero={name} role={roles[name]} className="h-12 w-12 rounded-none" />
      <span title={name} className="display min-w-0 flex-1 truncate text-lg text-text">{name}</span>
      <Points points={points} />
    </div>
  );

  return (
    <>
      <Card title="Maps" note={`Points of win rate that ${others} gain or lose there, next to how this hero usually does.`}>
        <div className="grid grid-cols-2 gap-6">
          <Group title="Best" edges={maps.best}>{map}</Group>
          <Group title="Hardest" edges={maps.worst}>{map}</Group>
        </div>
      </Card>
      <Card title="Opponents and teammates" note={`Points of win rate that ${others} gain or lose with each of them in the match.`}>
        <div className="grid grid-cols-3 gap-4">
          <Group title="Strong against" edges={enemies.best}>{other}</Group>
          <Group title="Struggles against" edges={enemies.worst}>{other}</Group>
          <Group title="Good together with" edges={partners.best}>{other}</Group>
        </div>
      </Card>
    </>
  );
}

export function OwnMatches({ hero, roles, matches }: Props) {
  const played = matchesOn(matches, hero);
  const { won, lost } = recordOf(matches, hero);
  const reports = reportAverages(matches, hero);

  return (
    <Card title="Your matches" note={played.length ? `${won} won and ${lost} lost of ${played.length} recorded or imported with this hero.` : undefined}>
      {played.length ? <MatchList matches={played.slice(-kShownMatches)} roles={roles} />
        : <Note>Import your match history, or keep Pick Advisor open while you play, and your matches on this hero show here.</Note>}
      {reports.matches >= kFewestReports && (
        <div>
          <h3 className="mb-2.5 text-[15px] font-semibold text-text">Your average in {reports.matches} match reports</h3>
          <dl className="grid grid-cols-4 gap-2.5">
            {reports.averages.map(({ name, value, unit }) => (
              <div key={name} className="flex flex-col-reverse justify-end border border-line/60 bg-page/35 px-4 py-3">
                <dt className="mt-1 text-[13px] leading-snug text-muted">{name}{!unit && ', per 10 minutes'}</dt>
                <dd className="display text-[26px] text-text">{value.toLocaleString('en-US')}{unit}</dd>
              </div>
            ))}
          </dl>
        </div>
      )}
    </Card>
  );
}
