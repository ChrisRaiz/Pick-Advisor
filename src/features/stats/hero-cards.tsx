import { useRef, useState } from 'react';
import { Clip } from '../../components/clip';
import { Picture } from '../../components/picture';
import { kRoleColours, RoleIcon } from '../../components/role-icon';
import { canAnimate } from '../../lib/animate';
import { heroPortrait } from '../../lib/art';
import { tilt } from '../../lib/tilt';

// Long enough that passing over a card doesn't start its clip
const kClipDelay = 180;

export interface PlayedHero {
  name: string;
  role: string;
  games: number;
  winRate: number;
}

function HeroCard({ hero: { name, role, games, winRate }, onOpen }: { hero: PlayedHero, onOpen: (hero: string) => void }) {
  const [isInAction, setInAction] = useState(false);
  const timer = useRef(0);
  const start = () => {
    window.clearTimeout(timer.current);

    if (canAnimate()) {
      timer.current = window.setTimeout(() => setInAction(true), kClipDelay);
    }
  };
  const stop = () => {
    window.clearTimeout(timer.current);
    setInAction(false);
  };

  return (
    <button
      type="button" onClick={() => onOpen(name)} onPointerEnter={start} onFocus={start} onBlur={stop} {...tilt}
      onPointerLeave={e => { tilt.onPointerLeave(e); stop(); }}
      className="tilt group relative block h-60 w-full overflow-hidden rounded-[3px] border border-line text-left"
      style={{ background: `radial-gradient(circle at 50% 35%, color-mix(in srgb, ${kRoleColours[role]} 85%, white), color-mix(in srgb, ${kRoleColours[role]} 50%, var(--color-page)) 48%, var(--color-page) 95%)` }}
    >
      <span aria-hidden="true" className="weave absolute inset-0" />
      <Picture src={heroPortrait(name)} className="absolute inset-x-0 top-0 h-52 w-full origin-bottom object-cover object-top transition-transform duration-300 group-hover:scale-108" />
      {isInAction && <Clip hero={name} className="absolute inset-0 h-full w-full" />}
      <span aria-hidden="true" className="absolute inset-x-0 bottom-0 h-36 bg-linear-to-t from-page from-35% to-transparent" />
      <span className="absolute top-2.5 left-2.5 grid h-7 w-7 place-items-center rounded-sm bg-page/80"><RoleIcon role={role} /></span>
      <span className="absolute inset-x-3.5 bottom-3">
        <span className="flex items-end justify-between gap-2">
          <span className="display min-w-0 truncate pr-1 text-2xl text-text">{name}</span>
          <span className="display text-2xl text-accent tabular-nums">{winRate}%</span>
        </span>
        <span aria-hidden="true" className="relative mt-2 block h-1 bg-text/20">
          <span className="absolute inset-y-0 left-0 bg-accent" style={{ width: `${winRate}%` }} />
          <span className="absolute -inset-y-1 left-1/2 w-px bg-text" />
        </span>
        <span className="mt-1.5 flex justify-between text-[13px] text-text/80">
          {games} {games === 1 ? 'game' : 'games'}
          <span aria-hidden="true" className="-translate-x-2 font-semibold text-text opacity-0 transition duration-200 group-hover:translate-x-0 group-hover:opacity-100">View →</span>
        </span>
      </span>
    </button>
  );
}

export const HeroCards = ({ heroes, onOpen }: { heroes: PlayedHero[], onOpen: (hero: string) => void }) => (
  <ul className="grid grid-cols-6 gap-4">
    {heroes.map(hero => <li key={hero.name} className="rise"><HeroCard hero={hero} onOpen={onOpen} /></li>)}
  </ul>
);
