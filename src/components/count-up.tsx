import { useLayoutEffect, useRef } from 'react';
import { canAnimate, countTo } from '../lib/animate';

const show = (value: number) => Math.round(value).toLocaleString('en-US');

export function CountUp({ value }: { value: number }) {
  const element = useRef<HTMLSpanElement>(null);

  useLayoutEffect(() => {
    if (!canAnimate()) {
      element.current.textContent = show(value);
      return undefined;
    }

    const animation = countTo(element.current, value, show);

    return () => { animation.cancel(); };
  }, [value]);

  // Its text is only set above, so that React and the animation don't both change it
  return <span ref={element} className="tabular-nums" />;
}
