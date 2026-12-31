import { animate, stagger } from 'animejs';
import { DataTable } from '../../components/data-table';
import { kRoleColours, RoleIcon } from '../../components/role-icon';
import { useAnimation } from '../../lib/animate';

export interface WinRate {
  name: string;
  winRate: number;
  games: number;
  role?: string;
}

// The line across every bar is an even record
export function WinRateChart({ rows }: { rows: WinRate[] }) {
  const root = useAnimation<HTMLUListElement>(() => {
    animate('.bar', { scaleX: [0, 1], duration: 800, delay: stagger(50), ease: 'outExpo' });
  }, [rows.map(({ name }) => name).join()]);

  return (
    <div>
      <ul ref={root} className="flex flex-col">
        {rows.map(({ name, winRate, games, role }) => (
          <li key={name} className="grid h-11 shrink-0 grid-cols-[150px_1fr_140px] items-center gap-4 text-[15px] hover:bg-raised/60">
            <span className="flex min-w-0 items-center gap-2.5 font-semibold text-text">
              {role && <RoleIcon role={role} />}<span className="truncate">{name}</span>
            </span>
            <span className="relative h-full" aria-hidden="true">
              <span className="absolute inset-x-0 top-1/2 h-2.5 -translate-y-1/2 -skew-x-[24deg] bg-line/60" />
              <span
                className="bar absolute top-1/2 left-0 h-2.5 origin-left -translate-y-1/2 -skew-x-[24deg]"
                style={{ width: `${winRate}%`, backgroundColor: kRoleColours[role] || 'var(--color-tank)' }}
              />
              <span className="absolute inset-y-0 left-1/2 border-l border-dashed border-text/60" />
            </span>
            <span className="flex items-baseline gap-2 tabular-nums">
              <span className="display w-14 text-right text-2xl text-text">{winRate}%</span>
              <span className="text-sm whitespace-nowrap text-muted">{games} games</span>
            </span>
          </li>
        ))}
      </ul>
      <div className="grid grid-cols-[150px_1fr_140px] gap-4 text-[13px] text-muted" aria-hidden="true">
        <span className="col-start-2 text-center">Even, 50%</span>
      </div>
    </div>
  );
}

export const WinRateTable = ({ rows, what }: { rows: WinRate[], what: string }) =>
  <DataTable head={[what, 'Win rate', 'Games']} rows={rows.map(({ name, winRate, games }) => [name, `${winRate}%`, games])} />;
