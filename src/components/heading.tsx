import type { ReactNode } from 'react';

const Slashes = () => (
  <span aria-hidden="true" className="flex shrink-0 gap-1">
    <span className="h-[18px] w-1.5 -skew-x-[18deg] bg-accent" />
    <span className="h-[18px] w-1 -skew-x-[18deg] bg-accent/45" />
  </span>
);

// A section's title with a line that runs to what can be done with it
export const Heading = ({ id, children, action }: { id?: string, children: ReactNode, action?: ReactNode }) => (
  <div className="flex min-h-9 items-center gap-3">
    <Slashes />
    <h2 id={id} className="display text-2xl leading-none text-text">{children}</h2>
    <span aria-hidden="true" className="h-px min-w-4 flex-1 bg-linear-to-r from-line to-transparent" />
    {action}
  </div>
);
