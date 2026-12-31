import { Bar, BarChart, CartesianGrid, LabelList, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { ChartTip } from '../../components/chart-tip';
import { DataTable } from '../../components/data-table';

export interface WinRate {
  name: string;
  winRate: number;
  games: number;
}

const kRowHeight = 32;
const kTick = { fill: 'var(--color-muted)', fontSize: 13 };

export const WinRateChart = ({ rows }: { rows: WinRate[] }) => (
  <ResponsiveContainer width="100%" height={rows.length * kRowHeight + 44}>
    <BarChart data={rows} layout="vertical" margin={{ top: 20, right: 44, bottom: 0, left: 0 }}>
      <CartesianGrid horizontal={false} stroke="var(--color-line)" />
      <XAxis type="number" domain={[0, 100]} ticks={[0, 25, 50, 75, 100]} tickFormatter={value => `${value}%`} tick={kTick} tickLine={false} axisLine={false} />
      <YAxis type="category" dataKey="name" width={130} tick={{ ...kTick, fill: 'var(--color-text)' }} tickLine={false} axisLine={false} interval={0} />
      <Tooltip
        cursor={{ fill: 'var(--color-raised)', stroke: 'none' }}
        content={({ active, payload }) => active && payload?.[0] && (
          <ChartTip title={payload[0].payload.name} rows={[
            { value: `${payload[0].payload.winRate}%`, name: 'won' }, { value: payload[0].payload.games, name: 'games' }
          ]} />
        )}
      />
      <ReferenceLine x={50} stroke="var(--color-muted)" strokeWidth={1.5} strokeDasharray="6 4" label={{ value: 'Even 50%', position: 'top', fill: 'var(--color-muted)', fontSize: 12 }} />
      <Bar dataKey="winRate" fill="var(--color-tank)" barSize={14} minPointSize={2} radius={[0, 4, 4, 0]} animationDuration={400}>
        <LabelList dataKey="winRate" position="right" formatter={value => `${value}%`} fill="var(--color-text)" fontSize={13}
          // Keeps the number readable where it crosses the line at 50%
          stroke="var(--color-panel)" strokeWidth={4} style={{ paintOrder: 'stroke' }}
        />
      </Bar>
    </BarChart>
  </ResponsiveContainer>
);

export const WinRateTable = ({ rows, what }: { rows: WinRate[], what: string }) =>
  <DataTable head={[what, 'Win rate', 'Games']} rows={rows.map(({ name, winRate, games }) => [name, `${winRate}%`, games])} />;
