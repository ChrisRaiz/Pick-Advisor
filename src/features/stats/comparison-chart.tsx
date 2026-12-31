import { animate, stagger } from 'animejs';
import { DataTable } from '../../components/data-table';
import { useAnimation } from '../../lib/animate';
import type { Comparison } from './compare';

// One extreme stat would make the others unreadable
const kLongest = 100;
const kShortest = 25;

const number = (value: number) => value.toLocaleString('en-US', { maximumFractionDigits: value < 100 ? 1 : 0 });
const signed = (value: number) => `${value > 0 ? '+' : ''}${value}%`;

// Bars to the right of the middle are better than other players, and to the left worse
export function ComparisonChart({ rows, others }: { rows: Comparison[], others: string }) {
  const limit = Math.max(kShortest, ...rows.map(({ better }) => Math.min(kLongest, Math.abs(better))));
  const root = useAnimation<HTMLUListElement>(() => {
    animate('.bar', { scaleX: [0, 1], duration: 800, delay: stagger(70), ease: 'outExpo' });
  }, [rows]);

  return (
    <div>
      <div className="mb-1 grid grid-cols-[190px_1fr_72px] gap-4 text-[13px] text-muted" aria-hidden="true">
        <span /><span className="flex justify-between"><span>← Worse</span><span>Better →</span></span>
      </div>
      <ul ref={root}>
        {rows.map(({ name, yours, typical, better }) => {
          const width = `${Math.min(kLongest, Math.abs(better)) / limit * 50}%`;

          return (
            <li key={name} className="grid h-16 grid-cols-[190px_1fr_72px] items-center gap-4 hover:bg-raised/60">
              <span>
                <span className="block text-[15px] font-semibold text-text">{name}</span>
                <span className="text-[13px] text-muted tabular-nums">{number(yours)}, others {number(typical)}</span>
              </span>
              <span className="relative h-full" aria-hidden="true">
                <span className="absolute inset-x-0 top-1/2 h-px bg-line" />
                <span
                  className={`bar absolute top-1/2 h-4 -translate-y-1/2 -skew-x-[24deg] ${better < 0 ? 'right-1/2 origin-right bg-bad' : 'left-1/2 origin-left bg-good'}`}
                  style={{ width, minWidth: 2 }}
                />
                <span className="absolute inset-y-0 left-1/2 border-l border-muted" />
              </span>
              <span className="display text-right text-2xl text-text tabular-nums">{signed(better)}</span>
            </li>
          );
        })}
      </ul>
      <p className="mt-2 text-[13px] text-muted">The others are {others}. Every number is per 10 minutes.</p>
    </div>
  );
}

export const ComparisonTable = ({ rows, others }: { rows: Comparison[], others: string }) => (
  <DataTable
    head={['Per 10 minutes', 'You', others[0].toUpperCase() + others.slice(1), 'Better or worse']}
    rows={rows.map(({ name, yours, typical, better }) => [name, number(yours), number(typical), signed(better)])}
  />
);
