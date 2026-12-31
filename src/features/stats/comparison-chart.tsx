import { Bar, BarChart, Cell, LabelList, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { ChartTip } from '../../components/chart-tip';
import { DataTable } from '../../components/data-table';
import type { Comparison } from './compare';

const kRowHeight = 44;
// One extreme stat would make the others unreadable
const kLongest = 100;
const kShortest = 25;

const number = (value: number) => value.toLocaleString('en-US', { maximumFractionDigits: value < 100 ? 1 : 0 });
const signed = (value: number) => `${value > 0 ? '+' : ''}${value}%`;

export function ComparisonChart({ rows, others }: { rows: Comparison[], others: string }) {
  const shown = rows.map(row => ({ ...row, length: Math.max(-kLongest, Math.min(kLongest, row.better)) }));
  // Room for the label past the longest bar
  const limit = Math.max(kShortest, ...shown.map(({ length }) => Math.abs(length))) * 1.25;

  return (
    <div>
      <div className="flex justify-between pl-[150px] text-xs text-muted" aria-hidden="true">
        <span>← Worse</span><span>Better →</span>
      </div>
      <ResponsiveContainer width="100%" height={rows.length * kRowHeight + 8}>
        <BarChart data={shown} layout="vertical" margin={{ top: 4, right: 0, bottom: 4, left: 0 }}>
          <XAxis type="number" domain={[-limit, limit]} hide />
          <YAxis type="category" dataKey="name" width={150} tick={{ fill: 'var(--color-text)', fontSize: 13 }} tickLine={false} axisLine={false} interval={0} />
          <Tooltip
            cursor={{ fill: 'var(--color-raised)', stroke: 'none' }}
            content={({ active, payload }) => active && payload?.[0] && (
              <ChartTip title={payload[0].payload.name} rows={[
                { value: number(payload[0].payload.yours), name: 'you, per 10 minutes' },
                { value: number(payload[0].payload.typical), name: others }
              ]} />
            )}
          />
          <ReferenceLine x={0} stroke="var(--color-muted)" />
          <Bar dataKey="length" barSize={16} minPointSize={2} radius={[0, 4, 4, 0]} animationDuration={400}>
            {shown.map(({ name, better }) => <Cell key={name} fill={better < 0 ? 'var(--color-damage)' : 'var(--color-tank)'} />)}
            <LabelList dataKey="better" position="right" formatter={value => signed(Number(value))} fill="var(--color-text)" fontSize={13} />
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

export const ComparisonTable = ({ rows, others }: { rows: Comparison[], others: string }) => (
  <DataTable
    head={['Per 10 minutes', 'You', others[0].toUpperCase() + others.slice(1), 'Better or worse']}
    rows={rows.map(({ name, yours, typical, better }) => [name, number(yours), number(typical), signed(better)])}
  />
);
