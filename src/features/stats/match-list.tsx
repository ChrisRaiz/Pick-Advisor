import { cn } from '../../lib/cn';
import type { MatchStats } from './match-stats';

const kResults: Record<string, { text: string, look: string }> = {
  victory: { text: 'Won', look: 'bg-good' }, defeat: { text: 'Lost', look: 'bg-bad' }, draw: { text: 'Draw', look: 'bg-muted' }
};

const Fact = ({ value, name }: { value: string | number, name: string }) => (
  <div className="flex flex-col-reverse text-right">
    <dt className="text-[13px] text-muted">{name}</dt>
    <dd className="display text-2xl text-text tabular-nums">{value}</dd>
  </div>
);

// Newest first
export const MatchList = ({ matches, isShort }: { matches: MatchStats[], isShort?: boolean }) => (
  <ul className="flex flex-col gap-2">
    {[...matches].reverse().map(match => {
      const result = kResults[match.result];

      return (
        <li key={match.startedAt} className="relative flex items-center gap-5 overflow-hidden bg-raised/70 py-3 pr-5 pl-7">
          <span className={cn('absolute inset-y-0 -left-2 w-5 -skew-x-12', result?.look || 'bg-line')} />
          <div className="min-w-0 flex-1">
            <p className="display truncate text-2xl text-text">{match.map || 'Unknown map'}</p>
            <p className="mt-1 truncate text-sm text-muted">
              {result?.text || 'Result unknown'} · {match.heroes.join(', ')} · {new Date(match.startedAt)
                .toLocaleString('en-US', { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' })}
            </p>
          </div>
          <dl className="flex shrink-0 gap-6">
            <Fact value={match.kills} name="Elims" />
            <Fact value={match.deaths} name="Deaths" />
            {!isShort && <Fact value={match.assists} name="Assists" />}
            {!isShort && <Fact value={Math.round(match.damage / match.minutes * 10).toLocaleString('en-US')} name="Damage per 10" />}
          </dl>
        </li>
      );
    })}
  </ul>
);
