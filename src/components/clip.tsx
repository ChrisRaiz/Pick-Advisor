import { useEffect, useRef, useState } from 'react';
import { onWatched } from '../lib/animate';
import { heroClip } from '../lib/art';
import { cn } from '../lib/cn';

// The hero in action, without sound. It fades in once it plays, so nothing shows when the file is missing.
export function Clip({ hero, className }: { hero: string, className?: string }) {
  const video = useRef<HTMLVideoElement>(null);
  const [isPlaying, setPlaying] = useState(false);

  useEffect(() => {
    setPlaying(false);

    return onWatched(isWatched => {
      if (isWatched) {
        // Refused when the file is missing or the page is closing
        video.current?.play().catch((): void => undefined);
      } else {
        video.current?.pause();
      }
    });
  }, [hero]);

  return (
    <video
      ref={video} src={heroClip(hero)} muted loop playsInline tabIndex={-1} aria-hidden="true" onPlaying={() => setPlaying(true)}
      className={cn('pointer-events-none object-cover transition-opacity duration-300', !isPlaying && 'opacity-0', className)}
    />
  );
}
