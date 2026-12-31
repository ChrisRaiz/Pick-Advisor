import { useLayoutEffect, useRef, useState } from 'react';

// How wide an element is, so that a drawing in it keeps its text size
export function useWidth() {
  const element = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(0);

  useLayoutEffect(() => {
    const watcher = new ResizeObserver(([{ contentRect }]) => setWidth(contentRect.width));

    watcher.observe(element.current);

    return () => watcher.disconnect();
  }, []);

  return [element, width] as const;
}
