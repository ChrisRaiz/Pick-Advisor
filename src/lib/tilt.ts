import type { PointerEvent } from 'react';
import { canAnimate } from './animate';

const kDegrees = 7;

// Leans an element with the `tilt` style towards the pointer, with light where the pointer is
export const tilt = {
  onPointerMove({ currentTarget: element, clientX, clientY }: PointerEvent<HTMLElement>) {
    if (canAnimate()) {
      const { left, top, width, height } = element.getBoundingClientRect();
      const x = (clientX - left) / width;
      const y = (clientY - top) / height;

      element.style.setProperty('--lean-x', `${(0.5 - y) * kDegrees}deg`);
      element.style.setProperty('--lean-y', `${(x - 0.5) * kDegrees}deg`);
      element.style.setProperty('--light', `${x * 100}% ${y * 100}%`);
    }
  },
  onPointerLeave({ currentTarget: element }: PointerEvent<HTMLElement>) {
    ['--lean-x', '--lean-y'].forEach(name => element.style.removeProperty(name));
  }
};
