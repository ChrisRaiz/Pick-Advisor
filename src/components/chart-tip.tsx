import type { ReactNode } from 'react';

// What a chart shows for the point under the mouse. The value comes first.
export const ChartTip = ({ title, rows }: { title: string, rows: { value: ReactNode, name: string, colour?: string }[] }) => (
  <div className="rounded-lg border bg-raised px-3 py-2 text-[13px] shadow-lg">
    <p className="mb-1 text-muted">{title}</p>
    {rows.map(({ value, name, colour }) => (
      <p key={name} className="flex items-center gap-2">
        {colour && <span className="h-0.5 w-3 rounded-full" style={{ backgroundColor: colour }} />}
        <strong className="font-bold text-text">{value}</strong>
        <span className="text-muted">{name}</span>
      </p>
    ))}
  </div>
);
