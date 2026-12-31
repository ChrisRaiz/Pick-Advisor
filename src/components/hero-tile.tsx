import type { ReactNode } from 'react';
import { heroPortrait } from '../lib/art';
import { cn } from '../lib/cn';
import { Picture } from './picture';
import { kRoleColours } from './role-icon';

// A hero to tick, with what to fill in once ticked
export const HeroTile = ({ hero, role, isOn, onToggle, children }: {
  hero: string, role: string, isOn: boolean, onToggle: () => void, children: ReactNode
}) => (
  <div className={cn('overflow-hidden rounded-[3px] border transition-colors', isOn ? 'border-accent bg-raised' : 'border-line/70 hover:border-muted')}>
    <label
      className="group relative block h-[116px] overflow-hidden has-focus-visible:outline-2 has-focus-visible:-outline-offset-2 has-focus-visible:outline-text"
      style={{ background: `linear-gradient(160deg, color-mix(in srgb, ${kRoleColours[role]} ${isOn ? 80 : 30}%, var(--color-page)), var(--color-page))` }}
    >
      <input type="checkbox" className="absolute top-2 right-2 z-10 h-[18px] w-[18px] accent-accent outline-none" checked={isOn} onChange={onToggle} />
      <Picture src={heroPortrait(hero)} className={cn('absolute inset-0 h-full w-full object-cover object-top transition duration-300 group-hover:scale-110', !isOn && 'opacity-60 group-hover:opacity-100')} />
      <span aria-hidden="true" className="absolute inset-x-0 bottom-0 h-14 bg-linear-to-t from-page to-transparent" />
      <span className="display absolute inset-x-2 bottom-1.5 truncate pr-1 text-[17px] text-text">{hero}</span>
    </label>
    {isOn && <div className="flex gap-1.5 p-1.5">{children}</div>}
  </div>
);
