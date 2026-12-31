import { animate } from 'animejs';
import { useAnimation } from '../lib/animate';
import { cn } from '../lib/cn';
import { Picture } from './picture';

// A scene behind the top of a page. It keeps its place next to the text however wide the window is.
export function Backdrop({ src, isDim }: { src: string, isDim?: boolean }) {
  const root = useAnimation<HTMLDivElement>(() => {
    animate('img', { opacity: [0, 1], x: [36, 0], duration: 900, ease: 'outCubic' });
  }, [src]);

  return (
    <div ref={root} aria-hidden="true" className="scene pointer-events-none absolute top-0 right-[max(0px,calc((100%-1500px)/2))] h-[540px] w-full max-w-[1500px]">
      <Picture key={src} src={src} className={cn('absolute inset-0 h-full w-full object-cover object-[60%_18%]', isDim && 'brightness-[.55] saturate-[.8]')} />
      <div className="weave absolute inset-0" />
    </div>
  );
}
