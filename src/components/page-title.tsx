import { useEffect, useRef } from 'react';
import type { ReactNode } from 'react';

// Takes the focus, so that the keyboard and screen readers continue from the new page
export function PageTitle({ children, note }: { children: ReactNode, note?: ReactNode }) {
  const title = useRef<HTMLHeadingElement>(null);

  useEffect(() => title.current.focus(), []);

  return (
    <header className="rise">
      <h1 ref={title} tabIndex={-1} className="display text-6xl text-text [text-shadow:0_2px_16px_#0008]">{children}</h1>
      {note && <p className="mt-2 max-w-[70ch] text-[15px] leading-relaxed text-text/85">{note}</p>}
    </header>
  );
}
