import { useState } from 'react';
import type { CSSProperties } from 'react';
import { rankEmblem } from '../../lib/art';
import { tierColour } from './tier-colour';

// Where the sparkles are, in percent, their size in pixels and when they light up, in seconds
const kSparkles = [[14, 20, 16, 0.5], [80, 12, 22, 1.2], [90, 62, 13, 2.3], [24, 78, 18, 3], [56, 40, 12, 3.7]];

// The player's rank, shining in the colour of its tier. Nothing shows when the picture is missing.
export function RankEmblem({ rank }: { rank: string }) {
  const [isLoaded, setLoaded] = useState(false);
  const src = rankEmblem(rank);

  return (
    <div
      // The glow reaches over what's beside it, which has to stay clickable
      aria-hidden="true" className="pointer-events-none relative shrink-0" hidden={!isLoaded}
      // An address in a style counts from the style sheet, not from the page
      style={{ '--emblem': `url("${new URL(src, document.baseURI).href}")` } as CSSProperties}
    >
      <span className="aura absolute -inset-12" style={{ background: `radial-gradient(closest-side, color-mix(in srgb, ${tierColour(rank)} 62%, transparent), transparent)` }} />
      <div className="float relative">
        <img src={src} alt="" draggable={false} className="h-32 max-w-none select-none" onLoad={() => setLoaded(true)} />
        <span className="emblem-shine absolute inset-0 overflow-hidden" />
        {kSparkles.map(([left, top, size, wait]) => (
          <span
            key={left} className="twinkle absolute bg-text"
            style={{ left: `${left}%`, top: `${top}%`, width: size, height: size, margin: -size / 2, '--wait': `${wait}s` } as CSSProperties}
          />
        ))}
      </div>
    </div>
  );
}
