import { animate, stagger } from 'animejs';
import { Picture } from '../../components/picture';
import { useAnimation } from '../../lib/animate';
import { rankEmblem } from '../../lib/art';
import { cn } from '../../lib/cn';
import { kRankNames, kTiers } from '../profile/ranks';
import { tierColour } from './tier-colour';

const kDivisions = 5;

// Every division of every tier, lit up to the player's rank
export function RankLadder({ value, high }: { value?: number, high?: number }) {
  const root = useAnimation<HTMLDivElement>(() => {
    if (value !== undefined) {
      animate('.lit', { opacity: [0, 1], scaleY: [0, 1], duration: 380, delay: stagger(22), ease: 'outBack' });
      animate('.here', { opacity: [0, 1], y: [-10, 0], duration: 350, delay: 22 * value });
    }
  }, [value]);

  return (
    <div ref={root} aria-hidden="true" className="flex max-w-[640px] gap-2">
      {kTiers.map((tier, i) => (
        <div key={tier} title={tier} className={cn('group flex-1 transition-opacity', !(value >= i * kDivisions) && 'opacity-45 hover:opacity-100')}>
          <div className="flex h-7 items-end gap-[3px]">
            {kRankNames.slice(i * kDivisions, (i + 1) * kDivisions).map((rank, division) => {
              const at = i * kDivisions + division;

              return (
                <span key={rank} className="relative h-3.5 flex-1">
                  <span
                    className={cn('absolute inset-0 origin-bottom -skew-x-[18deg]', at <= value ? 'lit' : 'opacity-40', at === high && at > value && 'opacity-100 outline outline-text')}
                    style={{ backgroundColor: tierColour(rank) }}
                  />
                  {at === value && <span className="here absolute -top-3 left-1/2 h-0 w-0 -translate-x-1/2 border-x-[5px] border-t-[7px] border-x-transparent border-t-text"><span className="ripple absolute -top-[13px] -left-[9px] h-[18px] w-[18px] rounded-full border border-text" /></span>}
                </span>
              );
            })}
          </div>
          <Picture src={rankEmblem(tier)} className="mx-auto mt-2 h-6 transition-transform duration-200 group-hover:scale-160" />
        </div>
      ))}
    </div>
  );
}
