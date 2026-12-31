import { animate, createScope } from 'animejs';
import { useLayoutEffect, useRef } from 'react';

const kKey = 'animations';

export const isAnimationOn = () => localStorage.getItem(kKey) !== 'off';
export const setAnimation = (on: boolean) => localStorage.setItem(kKey, on ? 'on' : 'off');

// Windows has a setting for less motion as well
export const canAnimate = () => isAnimationOn() && !matchMedia('(prefers-reduced-motion: reduce)').matches;

// Runs animations inside the element this gives a ref for. Names like '.bar' only match inside it.
export function useAnimation<T extends HTMLElement | SVGElement>(run: () => void, deps: unknown[]) {
  const root = useRef<T>(null);

  useLayoutEffect(() => {
    if (!canAnimate() || !root.current) {
      return undefined;
    }

    const scope = createScope({ root: root.current }).add(run);

    return () => { scope.revert(); };
  }, deps);

  return root;
}

// Counts up to a number. Nothing else may change the element's text.
export function countTo(element: HTMLElement, value: number, show: (value: number) => string) {
  const at = { value: 0 };

  return animate(at, { value, duration: 900, ease: 'outExpo', onUpdate: () => { element.textContent = show(at.value); } });
}
