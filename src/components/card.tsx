import { useId, useState } from 'react';
import type { ReactNode } from 'react';
import { cn } from '../lib/cn';
import { Button } from './button';

interface Props {
  title: string;
  // What it shows and how much it's based on
  note?: ReactNode;
  // The same numbers as a chart, for reading exactly or with a screen reader
  table?: ReactNode;
  className?: string;
  children: ReactNode;
}

export function Card({ title, note, table, className, children }: Props) {
  const [isTable, setTable] = useState(false);
  const id = useId();

  return (
    <section aria-labelledby={id} className={cn('flex min-w-0 flex-col gap-4 rounded-xl border bg-panel p-5', className)}>
      <header className="flex items-start gap-3">
        <div className="min-w-0 flex-1">
          <h2 id={id} className="text-base font-bold text-text">{title}</h2>
          {note && <p className="mt-1 text-[13px] leading-snug text-muted">{note}</p>}
        </div>
        {table && (
          <Button look="quiet" onClick={() => setTable(!isTable)}>{isTable ? 'Show chart' : 'Show table'}</Button>
        )}
      </header>
      {isTable ? table : children}
    </section>
  );
}
