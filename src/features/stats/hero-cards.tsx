import { Picture } from '../../components/picture';
import { kRoleColours, RoleIcon } from '../../components/role-icon';
import { heroPortrait } from '../../lib/art';

export interface PlayedHero {
  name: string;
  role: string;
  games: number;
  winRate: number;
}

export const HeroCards = ({ heroes, onOpen }: { heroes: PlayedHero[], onOpen: (hero: string) => void }) => (
  <ul className="grid grid-cols-6 gap-4">
    {heroes.map(({ name, role, games, winRate }) => (
      <li key={name} className="rise">
        <button
          type="button" onClick={() => onOpen(name)}
          className="group relative block h-60 w-full overflow-hidden rounded-[3px] border border-line text-left transition-colors hover:border-accent"
          style={{ background: `radial-gradient(circle at 50% 35%, color-mix(in srgb, ${kRoleColours[role]} 85%, white), color-mix(in srgb, ${kRoleColours[role]} 50%, var(--color-page)) 48%, var(--color-page) 95%)` }}
        >
          <span aria-hidden="true" className="weave absolute inset-0" />
          <Picture src={heroPortrait(name)} className="absolute inset-x-0 top-0 h-52 w-full object-cover object-top transition-transform duration-200 group-hover:scale-106 motion-reduce:transition-none" />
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
            <span className="mt-1.5 block text-[13px] text-text/80">{games} {games === 1 ? 'game' : 'games'}</span>
          </span>
        </button>
      </li>
    ))}
  </ul>
);
