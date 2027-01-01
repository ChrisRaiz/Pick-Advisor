import { animate } from 'animejs';
import { useEffect, useRef } from 'react';
import { useWidth } from '../lib/use-width';
import { useAnimation } from '../lib/animate';
import { heroBehind, heroScene, heroShape, mapPicture } from '../lib/art';
import { playScene } from '../lib/scene';

const kHeight = 540;

// A hero or a map behind the top of a page. It keeps its place next to the text however wide the window is.
export function Backdrop({ hero, map, isDim }: { hero?: string, map?: string, isDim?: boolean }) {
  const [box, width] = useWidth();
  const canvas = useRef<HTMLCanvasElement>(null);
  const root = useAnimation<HTMLDivElement>(() => {
    animate('canvas', { opacity: [0, 1], x: [36, 0], duration: 900, ease: 'outCubic' });
  }, [hero, map]);

  useEffect(() => width ? playScene(canvas.current, width, kHeight, {
    scene: hero ? heroScene(hero) : mapPicture(map), behind: hero && heroBehind(hero), shape: hero && heroShape(hero), isDim
  }) : undefined, [hero, map, isDim, width]);

  return (
    <div ref={root} aria-hidden="true" className="pointer-events-none absolute top-0 right-[max(0px,calc((100%-1500px)/2))] w-full max-w-[1500px]">
      <div ref={box}><canvas ref={canvas} className="block w-full text-accent-soft" style={{ height: kHeight }} /></div>
    </div>
  );
}
