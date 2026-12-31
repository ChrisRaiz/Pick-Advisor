import { animate, createScope } from 'animejs';
import { useLayoutEffect, useRef } from 'react';

const kKey = 'animations';

export const isAnimationOn = () => localStorage.getItem(kKey) !== 'off';

export function setAnimation(on: boolean) {
  localStorage.setItem(kKey, on ? 'on' : 'off');
  look();
}

// Windows has a setting for less motion as well
export const canAnimate = () => isAnimationOn() && !matchMedia('(prefers-reduced-motion: reduce)').matches;

const watchers = new Set<(isWatched: boolean) => void>();
let isHovered = false;

// Movement that goes on by itself only runs while the player looks at this window. During a match the game has the
// focus, so it costs nothing then.
const isWatched = () => canAnimate() && !document.hidden && (isHovered || document.hasFocus());

function look() {
  // For the styles
  document.documentElement.toggleAttribute('data-still', !canAnimate());
  document.documentElement.toggleAttribute('data-watched', isWatched());
  watchers.forEach(watcher => watcher(isWatched()));
}

export function startWatching() {
  const hover = (on: boolean) => () => { isHovered = on; look(); };

  document.documentElement.addEventListener('pointerenter', hover(true));
  document.documentElement.addEventListener('pointerleave', hover(false));
  window.addEventListener('focus', look);
  // Another program came to the front. The pointer may never report leaving.
  window.addEventListener('blur', hover(false));
  document.addEventListener('visibilitychange', look);
  look();
}

// Calls back now and whenever the player starts or stops looking. Gives a way to stop that.
export function onWatched(watcher: (isWatched: boolean) => void): () => void {
  watchers.add(watcher);
  watcher(isWatched());

  return () => { watchers.delete(watcher); };
}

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
