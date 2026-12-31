import type { ReactNode } from 'react';
import { cn } from '../lib/cn';

// The first columns hold text, and the others numbers
export const DataTable = ({ head, rows, textColumns = 1 }: { head: string[], rows: ReactNode[][], textColumns?: number }) => (
  <div className="overflow-x-auto">
    <table className="w-full text-sm text-text">
      <thead>
        <tr>{head.map((name, i) => (
          <th key={name} scope="col" className={cn('border-b border-line py-2 pr-4 align-bottom font-semibold text-muted', i < textColumns ? 'text-left' : 'text-right')}>{name}</th>
        ))}</tr>
      </thead>
      <tbody>
        {rows.map((cells, i) => (
          <tr key={i} className="hover:bg-raised/60">{cells.map((cell, j) => (
            <td key={j} className={cn('border-b border-line/60 py-2 pr-4 tabular-nums', j < textColumns ? 'text-left' : 'text-right')}>{cell ?? '–'}</td>
          ))}</tr>
        ))}
      </tbody>
    </table>
  </div>
);
