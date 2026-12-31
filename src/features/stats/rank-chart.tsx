import { animate } from 'animejs';
import { useState } from 'react';
import type { KeyboardEvent, PointerEvent } from 'react';
import { DataTable } from '../../components/data-table';
import { kRoleColours } from '../../components/role-icon';
import { rankEmblem } from '../../lib/art';
import { useAnimation } from '../../lib/animate';
import { inSeasonOrder, kRankNames, kRankRoles, kTiers, seasonLabel } from '../profile/ranks';
import type { RankHistory } from '../profile/ranks';
import type { RankRow } from './compare';
import { tierColour } from './tier-colour';
import { useWidth } from '../../lib/use-width';

const kHeight = 460;
const kPlot = { left: 140, right: 20, bottom: 28 };
const kDivisions = 5;

// Lines over a band for each tier, so that a rank can be read without looking at the edge
export function RankChart({ rows }: { rows: RankRow[] }) {
  const [box, width] = useWidth();
  const [shown, setShown] = useState<number>();
  const root = useAnimation<SVGSVGElement>(() => {
    if (!width) {
      return;
    }

    animate('.line', { strokeDashoffset: [1, 0], duration: 1100, ease: 'inOutQuad' });
    animate('.dot', { opacity: [0, 1], duration: 300, delay: 800 });
  }, [rows.length, width > 0]);
  const values = rows.flatMap(row => kRankRoles.map(role => row[role] as number)).filter(value => value !== undefined);
  const lowest = Math.floor(Math.min(...values) / kDivisions);
  const tiers = kTiers.slice(lowest, Math.floor(Math.max(...values) / kDivisions) + 1);
  const band = (kHeight - kPlot.bottom) / tiers.length;
  const column = (width - kPlot.left - kPlot.right) / rows.length;
  const x = (at: number) => kPlot.left + (at + 0.5) * column;
  // Half a division of room below the lowest one of a tier
  const y = (value: number) => kHeight - kPlot.bottom - (value + 0.5 - lowest * kDivisions) / kDivisions * band;
  const roles = kRankRoles.filter(role => rows.some(row => row[role] !== undefined));
  const row = rows[shown];

  const point = (e: PointerEvent<SVGSVGElement>) => {
    const at = Math.floor((e.clientX - e.currentTarget.getBoundingClientRect().left - kPlot.left) / column);

    setShown(Math.max(0, Math.min(rows.length - 1, at)));
  };
  const step = (e: KeyboardEvent) => {
    const by = { ArrowLeft: -1, ArrowRight: 1 }[e.key];

    if (by) {
      e.preventDefault();
      setShown(Math.max(0, Math.min(rows.length - 1, (shown ?? (by > 0 ? -1 : rows.length)) + by)));
    }
  };

  return (
    <div>
      <ul className="mb-3 flex gap-5 text-sm text-muted">
        {roles.map(role => (
          <li key={role} className="flex items-center gap-2">
            <span className="h-[3px] w-5" style={{ backgroundColor: kRoleColours[role] }} />{role}
          </li>
        ))}
      </ul>
      <div ref={box} className="relative" style={{ height: kHeight }}>
        {width > 0 && (
          <svg
            ref={root} width={width} height={kHeight} tabIndex={0} role="img"
            aria-label="Your rank at the end of each season. Show table has every number."
            onPointerMove={point} onPointerLeave={() => setShown(undefined)} onKeyDown={step} onBlur={() => setShown(undefined)}
          >
            {tiers.map((tier, i) => {
              const top = kHeight - kPlot.bottom - (i + 1) * band;

              return (
                <g key={tier}>
                  <rect x={0} y={top + 1} width={width} height={band - 2} fill={tierColour(tier)} fillOpacity={0.11} />
                  <rect x={0} y={top + 1} width={4} height={band - 2} fill={tierColour(tier)} />
                  <image href={rankEmblem(tier)} x={12} y={top + band / 2 - 13} width={28} height={26} />
                  <text x={48} y={top + band / 2 + 5} fill="var(--color-text)" fontSize={14} fontWeight={600}>{tier}</text>
                </g>
              );
            })}
            {rows.map((one, i) => (
              <text key={one.season} x={x(i)} y={kHeight - 6} textAnchor="middle" fill={i === shown ? 'var(--color-text)' : 'var(--color-muted)'} fontSize={13}>{one.season}</text>
            ))}
            {row && <line x1={x(shown)} x2={x(shown)} y1={0} y2={kHeight - kPlot.bottom} stroke="var(--color-text)" strokeOpacity={0.5} />}
            {roles.map(role => (
              <g key={role} stroke={kRoleColours[role]} fill="none">
                {rows.slice(1).map((one, i) => rows[i][role] !== undefined && one[role] !== undefined && (
                  <path
                    key={one.season} className="line" pathLength={1} strokeDasharray={1} strokeWidth={3} strokeLinecap="round"
                    d={`M${x(i)} ${y(rows[i][role] as number)}L${x(i + 1)} ${y(one[role] as number)}`}
                  />
                ))}
                {rows.map((one, i) => one[role] !== undefined && (
                  <circle
                    key={one.season} className="dot" cx={x(i)} cy={y(one[role] as number)} r={i === shown ? 7 : 5}
                    fill={kRoleColours[role]} stroke="var(--color-panel)" strokeWidth={2}
                  />
                ))}
              </g>
            ))}
          </svg>
        )}
        {row && (
          <div
            role="status" className="cut-small pointer-events-none absolute top-2 z-10 bg-line px-4 py-3 text-sm whitespace-nowrap"
            style={shown < rows.length / 2 ? { left: x(shown) + 14 } : { right: width - x(shown) + 14 }}
          >
            <p className="mb-1 text-muted">{row.season}</p>
            {roles.filter(role => row[role] !== undefined).map(role => (
              <p key={role} className="flex items-center gap-2">
                <span className="h-[3px] w-3" style={{ backgroundColor: kRoleColours[role] }} />
                <strong className="font-semibold text-text">{kRankNames[row[role] as number]}</strong>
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
