import { heroPortrait } from '../lib/art';
import { cn } from '../lib/cn';
import { Picture } from './picture';
import { kRoleColours } from './role-icon';

// A hero on the colour of their role
export const Portrait = ({ hero, role, className }: { hero: string, role?: string, className?: string }) => (
  <span
    className={cn('relative block shrink-0 overflow-hidden rounded-sm', className)}
    style={{ background: `linear-gradient(160deg, color-mix(in srgb, ${kRoleColours[role] || 'var(--color-muted)'} 75%, var(--color-page)), color-mix(in srgb, ${kRoleColours[role] || 'var(--color-muted)'} 18%, var(--color-page)))` }}
  >
    <Picture src={heroPortrait(hero)} className="absolute inset-0 h-full w-full object-cover object-top transition-transform duration-300 group-hover:scale-115" />
  </span>
);
