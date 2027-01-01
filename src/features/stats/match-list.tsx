import { Picture } from '../../components/picture';
import { Portrait } from '../../components/portrait';
import { mapPicture } from '../../lib/art';
import { cn } from '../../lib/cn';
import { tilt } from '../../lib/tilt';
import type { MatchStats } from './match-stats';

const kResults: Record<string, { text: string, look: string, colour: string }> = {
  victory: { text: 'Victory', look: 'bg-good text-page', colour: 'bg-good' },
  defeat: { text: 'Defeat', look: 'bg-bad text-page', colour: 'bg-bad' },
  draw: { text: 'Draw', look: 'bg-muted text-page', colour: 'bg-muted' }
};
const kUnknown = { text: 'No result', look: 'bg-line text-text', colour: 'bg-line' };

const Fact = ({ value, name }: { value: string | number, name: string }) => (
  <div className="flex flex-col-reverse">
    <dt className="text-[13px] text-text/75">{name}</dt>
    <dd className="display text-2xl text-text tabular-nums">{value}</dd>
  </div>
);

const Result = ({ result }: Pick<MatchStats, 'result'>) => {
  const { text, look } = kResults[result] || kUnknown;

  return <span className={cn('display -skew-x-6 px-2.5 py-1 text-base', look)}>{text}</span>;
};

const when = ({ startedAt }: MatchStats) =>
  new Date(startedAt).toLocaleString('en-US', { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' });

interface Props {
  matches: MatchStats[];
  roles: Record<string, string>;
}

const Heroes = ({ heroes, roles }: { heroes: string[], roles: Record<string, string> }) => (
  <span className="flex gap-1.5">
    {heroes.slice(0, 4).map(hero => (
      <span key={hero} title={hero}>
        <Portrait hero={hero} role={roles[hero]} className="h-9 w-9 border border-text/30" /><span className="sr-only">{hero}</span>
      </span>
    ))}
  </span>
);

// Newest first
export const MatchCards = ({ matches, roles }: Props) => (
  <ul className="grid grid-cols-4 gap-4">
    {[...matches].reverse().map(match => (
      <li key={match.startedAt} className="rise">
        <div {...tilt} className="tilt group relative h-52 overflow-hidden rounded-[3px] border border-line bg-raised">
          {match.map && <Picture src={mapPicture(match.map)} className="absolute inset-0 h-full w-full object-cover transition-transform duration-500 group-hover:scale-110" />}
          <span aria-hidden="true" className="absolute inset-0 bg-linear-to-t from-page from-22% via-page/65 via-52% to-page/5" />
          <span aria-hidden="true" className={cn('absolute inset-x-0 bottom-0 h-1', (kResults[match.result] || kUnknown).colour)} />
          <div className="relative flex h-full flex-col justify-between p-4">
            <div className="flex items-start justify-between"><Result result={match.result} /><Heroes heroes={match.heroes} roles={roles} /></div>
            <div>
              <p className="display truncate text-2xl text-text">{match.map || 'Unknown map'}</p>
              <p className="mt-1 text-[13px] text-text/75">{when(match)}</p>
              <dl className="mt-2.5 flex gap-5">
                <Fact value={match.kills} name="Elims" />
                <Fact value={match.deaths} name="Deaths" />
                <Fact value={match.assists} name="Assists" />
              </dl>
            </div>
          </div>
        </div>
      </li>
    ))}
  </ul>
);

export const MatchList = ({ matches, roles }: Props) => (
  <ul className="@container flex flex-col gap-2.5">
    {[...matches].reverse().map(match => (
      <li key={match.startedAt} className="group relative flex h-[92px] items-center gap-4 overflow-hidden rounded-[3px] border border-line/70 bg-raised/60 pr-6 pl-8 transition hover:translate-x-1.5 hover:border-muted @4xl:gap-6">
        <span aria-hidden="true" className="absolute inset-y-0 left-0 w-[56%] overflow-hidden">
          {match.map && <Picture src={mapPicture(match.map)} className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-108" />}
        </span>
        <span aria-hidden="true" className="absolute inset-y-0 left-0 w-[57%] bg-linear-to-r from-page/80 via-page/45 to-raised" />
        <span aria-hidden="true" className={cn('absolute inset-y-0 left-0 w-1.5 transition-all duration-300 group-hover:w-3', (kResults[match.result] || kUnknown).colour)} />
        <div className="relative w-24 @4xl:w-28"><Result result={match.result} /></div>
        <div className="relative min-w-0 flex-1 [text-shadow:0_1px_6px_#000c]">
          <p className="display truncate text-3xl text-text">{match.map || 'Unknown map'}</p>
          <p className="mt-1 truncate text-sm text-text/90">{match.mode && `${match.mode} · `}{when(match)}</p>
        </div>
        <div className="relative hidden @3xl:block @4xl:w-44"><Heroes heroes={match.heroes} roles={roles} /></div>
        <dl className="relative grid grid-cols-[44px_44px_48px_92px] gap-3 @4xl:grid-cols-[52px_52px_52px_96px] @4xl:gap-4 text-right">
          <Fact value={match.kills} name="Elims" />
          <Fact value={match.deaths} name="Deaths" />
          <Fact value={match.assists} name="Assists" />
          <Fact value={match.damage === undefined ? '–' : Math.round(match.damage / match.minutes * 10).toLocaleString('en-US')} name="Damage per 10" />
        </dl>
      </li>
    ))}
  </ul>
);
