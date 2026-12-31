import { CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { ChartTip } from '../../components/chart-tip';
import { DataTable } from '../../components/data-table';
import { inSeasonOrder, kRankNames, kRankRoles, seasonLabel } from '../profile/ranks';
import type { RankHistory } from '../profile/ranks';
import type { RankRow } from './compare';

const kColours: Record<string, string> = {
  Tank: 'var(--color-tank)', Damage: 'var(--color-damage)', Support: 'var(--color-support)'
};
const kDivisions = 5;
const kTick = { fill: 'var(--color-muted)', fontSize: 13 };

export function RankChart({ rows }: { rows: RankRow[] }) {
  const values = rows.flatMap(row => kRankRoles.map(role => row[role] as number)).filter(value => value !== undefined);
  // Whole tiers, so that every line is the start of one
  const bottom = Math.floor(Math.min(...values) / kDivisions) * kDivisions;
  const top = Math.min(kRankNames.length - 1, Math.floor(Math.max(...values) / kDivisions + 1) * kDivisions);
  const ticks = kRankNames.map((_, i) => i).filter(i => i % kDivisions === 0 && i >= bottom && i <= top);
  const roles = kRankRoles.filter(role => rows.some(row => row[role] !== undefined));

  return (
    <div>
      <ul className="mb-3 flex list-none gap-5 text-[13px] text-muted">
        {roles.map(role => (
          <li key={role} className="flex items-center gap-2">
            <span className="h-0.5 w-4 rounded-full" style={{ backgroundColor: kColours[role] }} />{role}
          </li>
        ))}
      </ul>
      <ResponsiveContainer width="100%" height={360}>
        <LineChart data={rows} margin={{ top: 8, right: 24, bottom: 0, left: 0 }}>
          <CartesianGrid vertical={false} stroke="var(--color-line)" />
          <XAxis dataKey="season" tick={kTick} tickLine={false} axisLine={false} padding={{ left: 24, right: 24 }} />
          <YAxis domain={[bottom, top]} ticks={ticks} tickFormatter={value => kRankNames[value]} width={104} tick={kTick} tickLine={false} axisLine={false} />
          <Tooltip
            cursor={{ stroke: 'var(--color-muted)', strokeWidth: 1 }}
            content={({ active, payload, label }) => active && payload?.length > 0 && (
              <ChartTip title={String(label)} rows={payload.map(({ name, value, color }) =>
                ({ value: kRankNames[value as number], name: String(name), colour: color }))} />
            )}
          />
          {roles.map(role => (
            <Line
              key={role} dataKey={role} stroke={kColours[role]} strokeWidth={2} strokeLinecap="round" animationDuration={400}
              dot={{ r: 4, fill: kColours[role], stroke: 'var(--color-panel)', strokeWidth: 2 }}
              activeDot={{ r: 5, fill: kColours[role], stroke: 'var(--color-panel)', strokeWidth: 2 }}
            />
          ))}
        </LineChart>
      </ResponsiveContainer>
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
