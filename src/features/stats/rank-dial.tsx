import { animate, stagger } from 'animejs';
import { useAnimation } from '../../lib/animate';
import { kTierColours } from '../career-import/emblems';
import { kRankNames, kTiers } from '../profile/ranks';
import { Gem } from './gem';
import { tierColour } from './tier-colour';

const kCentre = 170;
const kRadius = 138;
// It starts at the lower left and goes around the top
const kStart = -225;
const kTier = 30;
const kDivision = 5.5;
const kGap = 1.3;
const kTicks = 91;

const angleOf = (value: number) => kStart + 1.25 + Math.floor(value / 5) * kTier + value % 5 * kDivision;

function point(angle: number, radius: number) {
  const turn = angle * Math.PI / 180;

  return `${(kCentre + Math.cos(turn) * radius).toFixed(2)} ${(kCentre + Math.sin(turn) * radius).toFixed(2)}`;
}

const arc = (from: number, to: number) => `M${point(from, kRadius)}A${kRadius} ${kRadius} 0 0 1 ${point(to, kRadius)}`;

// Every division of every tier, lit up to the player's rank
export function RankDial({ value, name, high }: { value?: number, name?: string, high?: number }) {
  const tier = value === undefined ? -1 : Math.floor(value / 5);
  const marked = angleOf(value ?? 0) + (kDivision - kGap) / 2;
  const root = useAnimation<HTMLDivElement>(() => {
    animate('.tick', { opacity: [0, 1], duration: 300, delay: stagger(8) });

    if (value === undefined) {
      return;
    }

    animate('.lit', { opacity: [0, 1], strokeWidth: [30, 16], duration: 450, delay: stagger(26, { start: 150 }), ease: 'outQuad' });
    animate('.marker', { rotate: [kStart, marked], duration: 450 + 26 * value, delay: 150, ease: 'outQuad' });
  }, [value]);

  return (
    <div ref={root} className="relative h-[340px] w-[340px] shrink-0" role="img" aria-label={name ? `Rank: ${name}` : 'No rank yet'}>
      <svg viewBox="0 0 340 340" className="absolute inset-0">
        <circle cx={kCentre} cy={kCentre} r={150} fill="var(--color-page)" fillOpacity={0.55} />
        {Array.from({ length: kTicks }, (_, i) => {
          const angle = kStart + i * 3;

          return <path key={i} className="tick" d={`M${point(angle, 154)}L${point(angle, i % 10 ? 158 : 164)}`} stroke="var(--color-muted)" strokeOpacity={i % 10 ? 0.4 : 0.9} />;
        })}
        {kRankNames.map((rank, i) => {
          const isLit = value !== undefined && i <= value;
          const from = angleOf(i);

          return (
            <path
              key={rank} className={isLit ? 'lit' : undefined} d={arc(from, from + kDivision - kGap)} fill="none" strokeWidth={16}
              stroke={tierColour(rank)} strokeOpacity={isLit ? 1 : 0.3}
            />
          );
        })}
        <circle cx={kCentre} cy={kCentre} r={117} fill="none" stroke="var(--color-tier)" strokeOpacity={0.35} strokeDasharray="2 7" />
        {value !== undefined && (
          <g className="marker" style={{ transformOrigin: `${kCentre}px ${kCentre}px`, transform: `rotate(${marked}deg)` }}>
            <path d={`M${kCentre + 126} ${kCentre}l-11 -7v14z`} fill="var(--color-text)" />
          </g>
        )}
        {high > value && <path d={arc(angleOf(high), angleOf(high) + kDivision - kGap)} fill="none" strokeWidth={16} stroke="var(--color-text)" />}
      </svg>
      <div className="absolute inset-0 grid place-items-center">
        <Gem colour={kTierColours[kTiers[tier]]} sides={4 + Math.ceil(Math.max(0, tier) / 2)} />
      </div>
    </div>
  );
}
