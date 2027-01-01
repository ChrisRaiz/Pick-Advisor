import { animate } from 'animejs';
import { useId, useState } from 'react';
import type { KeyboardEvent, PointerEvent } from 'react';
import { DataTable } from '../../components/data-table';
import { kRoleColours, RoleIcon } from '../../components/role-icon';
import { rankEmblem } from '../../lib/art';
import { useAnimation } from '../../lib/animate';
import { cn } from '../../lib/cn';
import { inSeasonOrder, kRankNames, kRankRoles, kTiers, seasonLabel } from '../profile/ranks';
import type { RankHistory } from '../profile/ranks';
import type { RankRow } from './compare';
import { smoothPath } from './smooth-path';
import { tierColour } from './tier-colour';
import { useWidth } from '../../lib/use-width';

const kHeight = 440;
// Room on the right for the emblem of the newest rank
const kPlot = { left: 132, right: 44, top: 12, bottom: 34 };
const kDivisions = 5;
const kLabelWidth = 60;

// A season's place in the row, and the rank
type Point = [at: number, value: number];

// One role in front with the others behind it, over a line for each tier
export function RankChart({ rows }: { rows: RankRow[] }) {
  const [box, width] = useWidth();
  const [shown, setShown] = useState<number>();
  const pointsOf = (role: string): Point[] => rows.flatMap((row, at): Point[] => row[role] === undefined ? [] : [[at, row[role] as number]]);
  const roles = kRankRoles.filter(role => pointsOf(role).length);
  const newest = (role: string) => pointsOf(role).pop()[1];
  const [chosen, setChosen] = useState<string>();
  // The one played at the highest rank
  const front = roles.includes(chosen) ? chosen : [...roles].sort((a, b) => newest(b) - newest(a))[0];
  const id = useId();
  const root = useAnimation<SVGSVGElement>(() => {
    if (!width) {
      return;
    }

    animate('.line', { strokeDashoffset: [1, 0], duration: 1000, ease: 'inOutQuad' });
    animate('.fill', { opacity: [0, 1], duration: 700, delay: 500 });
    animate('.end', { opacity: [0, 1], scale: [0.4, 1], duration: 500, delay: 800, ease: 'outBack' });
  }, [rows.length, width > 0, front]);
  const values = rows.flatMap(row => kRankRoles.map(role => row[role] as number)).filter(value => value !== undefined);
  const lowest = Math.floor(Math.min(...values) / kDivisions);
  const tiers = kTiers.slice(lowest, Math.floor(Math.max(...values) / kDivisions) + 1);
  const [floor, right] = [kHeight - kPlot.bottom, width - kPlot.right];
  const band = (floor - kPlot.top) / tiers.length;
  const column = (right - kPlot.left) / Math.max(1, rows.length - 1);
  const x = (at: number) => kPlot.left + at * column;
  // Half a division of room below the lowest one of a tier
  const y = (value: number) => floor - (value + 0.5 - lowest * kDivisions) / kDivisions * band;
  const row = rows[shown];
  // Labels would run into each other with many seasons
  const every = Math.ceil(kLabelWidth / column);

  const point = (e: PointerEvent<SVGSVGElement>) => {
    const at = Math.round((e.clientX - e.currentTarget.getBoundingClientRect().left - kPlot.left) / column);

    setShown(Math.max(0, Math.min(rows.length - 1, at)));
  };
  const step = (e: KeyboardEvent) => {
    const by = { ArrowLeft: -1, ArrowRight: 1 }[e.key];

    if (by) {
      e.preventDefault();
      setShown(Math.max(0, Math.min(rows.length - 1, (shown ?? (by > 0 ? -1 : rows.length)) + by)));
    }
  };
  const line = (role: string) => {
    const points = pointsOf(role);
    const isFront = role === front;
    const colour = kRoleColours[role];
    const path = smoothPath(points.map(([at, value]) => [x(at), y(value)]));
    const [last, rank] = points[points.length - 1];

    return (
      <g key={role} opacity={isFront ? 1 : 0.4}>
        {isFront && (
          <>
            <path className="fill" d={`${path}L${x(last)} ${floor}L${x(points[0][0])} ${floor}Z`} fill={`url(#${id}fill)`} />
            <path className="line" d={path} pathLength={1} strokeDasharray={1} fill="none" stroke={colour} strokeOpacity={0.22} strokeWidth={11} strokeLinecap="round" />
          </>
        )}
        <path className="line" d={path} pathLength={1} strokeDasharray={1} fill="none" stroke={colour} strokeWidth={isFront ? 3 : 2} strokeLinecap="round" />
        {points.map(([at, value]) => (
          <circle
            key={at} cx={x(at)} cy={y(value)} r={at === shown ? 6.5 : isFront ? 4.5 : 3}
            fill={isFront ? 'var(--color-panel)' : colour} stroke={colour} strokeWidth={isFront ? 2.5 : 0}
          />
        ))}
        {isFront && (
          <g className="end" style={{ transformOrigin: `${x(last)}px ${y(rank)}px` }}>
            <circle cx={x(last)} cy={y(rank)} r={21} fill="var(--color-panel)" stroke={colour} strokeWidth={2} />
            <image href={rankEmblem(kRankNames[rank])} x={x(last) - 15} y={y(rank) - 14} width={30} height={28} />
          </g>
        )}
      </g>
    );
  };

  return (
    <div>
      <div role="group" aria-label="Role in front" className="mb-4 flex gap-2.5">
        {roles.map(role => (
          <button
            key={role} type="button" aria-pressed={role === front} onClick={() => setChosen(role)}
            className={cn(
              'flex flex-1 items-center gap-3 border border-l-[3px] bg-page/35 px-3.5 py-2.5 text-left transition hover:bg-raised',
              role === front ? 'border-muted/60' : 'border-line/60 opacity-80 hover:opacity-100'
            )}
            style={{ borderLeftColor: kRoleColours[role] }}
          >
            <RoleIcon role={role} size={18} />
            <span>
              <span className="display block text-xl text-text">{kRankNames[newest(role)]}</span>
              <span className="text-[13px] text-muted">{role}</span>
            </span>
          </button>
        ))}
      </div>
      <div ref={box} className="relative" style={{ height: kHeight }}>
        {width > 0 && (
          <svg
            ref={root} width={width} height={kHeight} tabIndex={0} role="img"
            aria-label="Your rank at the end of each season. Show table has every number."
            onPointerMove={point} onPointerLeave={() => setShown(undefined)} onKeyDown={step} onBlur={() => setShown(undefined)}
          >
            <defs>
              <linearGradient id={`${id}fill`} x1="0" y1="0" x2="0" y2="1">
                <stop offset="0" stopColor={kRoleColours[front]} stopOpacity={0.34} />
                <stop offset="1" stopColor={kRoleColours[front]} stopOpacity={0} />
              </linearGradient>
              {tiers.map(tier => (
                <linearGradient key={tier} id={`${id}${tier}`}>
                  <stop offset="0" stopColor={tierColour(tier)} stopOpacity={0.24} />
                  <stop offset="1" stopColor={tierColour(tier)} stopOpacity={0} />
                </linearGradient>
              ))}
            </defs>
            {tiers.map((tier, i) => {
              const bottom = floor - i * band;

              return (
                <g key={tier}>
                  <rect x={0} y={bottom - band + 1} width={kPlot.left + 90} height={band - 1} fill={`url(#${id}${tier})`} />
                  <line x1={0} x2={width} y1={bottom} y2={bottom} stroke="var(--color-line)" strokeDasharray={i ? '3 6' : undefined} />
                  <image href={rankEmblem(tier)} x={10} y={bottom - band / 2 - 15} width={32} height={30} />
                  <text x={50} y={bottom - band / 2 + 6} className="display" fill="var(--color-text)" fontSize={18}>{tier}</text>
                </g>
              );
            })}
            {rows.map((one, i) => ((rows.length - 1 - i) % every === 0 || i === shown) && (
              <text
                key={one.season} x={x(i)} y={kHeight - 8} textAnchor="middle" fontSize={13}
                fill={i === shown ? 'var(--color-text)' : 'var(--color-muted)'}
                // The one in hand replaces its neighbours
                opacity={shown !== undefined && i !== shown && Math.abs(i - shown) < every ? 0 : 1}
              >
                {one.season}
              </text>
            ))}
            {row && <line x1={x(shown)} x2={x(shown)} y1={kPlot.top} y2={floor} stroke="var(--color-text)" strokeOpacity={0.45} />}
            {[...roles.filter(role => role !== front), front].map(line)}
          </svg>
        )}
        {row && (
          <div
            role="status" className="cut-small pointer-events-none absolute top-3 z-10 bg-line px-4 py-3 text-sm whitespace-nowrap"
            style={shown < rows.length / 2 ? { left: x(shown) + 14 } : { right: width - x(shown) + 14 }}
          >
            <p className="mb-1.5 text-muted">{row.season}</p>
            {roles.filter(role => row[role] !== undefined).map(role => (
              <p key={role} className="flex items-center gap-2.5 py-0.5">
                <span className="h-4 w-[3px]" style={{ backgroundColor: kRoleColours[role] }} />
                <strong className="display text-lg font-normal text-text">{kRankNames[row[role] as number]}</strong>
                <span className="text-muted">{role}</span>
              </p>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

export const RankTable = ({ history }: { history: RankHistory }) => (
  <DataTable
    head={['Season', ...kRankRoles.flatMap(role => [role, `${role} high`])]}
    rows={Object.keys(history).sort(inSeasonOrder).reverse().map(season => [
      seasonLabel(season), ...kRankRoles.flatMap(role => [history[season][role]?.final, history[season][role]?.high])
    ])}
  />
);
