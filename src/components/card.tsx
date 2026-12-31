import { useId, useState } from 'react';
import type { ReactNode } from 'react';
import { cn } from '../lib/cn';
import { Button } from './button';
import { Heading } from './heading';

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
    <section aria-labelledby={id} className={cn('rise panel flex min-w-0 flex-col gap-4 p-6', className)}>
      <header>
        <Heading
          id={id}
          action={table && <Button look="quiet" onClick={() => setTable(!isTable)}>{isTable ? 'Show chart' : 'Show table'}</Button>}
        >
          {title}
        </Heading>
        {note && <p className="mt-2 text-sm leading-snug text-muted">{note}</p>}
      </header>
      {isTable ? table : children}
    </section>
  );
}

export const Note = ({ children }: { children: ReactNode }) =>
  <p className="max-w-[65ch] text-[15px] leading-relaxed text-muted">{children}</p>;
