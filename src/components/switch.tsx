import { Switch as BaseSwitch } from '@base-ui/react/switch';
import type { ReactNode } from 'react';

export const Switch = ({ label, children, checked, onChange }: {
  label: string, children: ReactNode, checked: boolean, onChange: (checked: boolean) => void
}) => (
  <label className="flex items-start gap-4">
    <BaseSwitch.Root
      checked={checked} onCheckedChange={onChange}
      className="mt-0.5 flex h-6 w-11 shrink-0 -skew-x-12 items-center bg-line p-1 transition-colors data-checked:bg-accent"
    >
      <BaseSwitch.Thumb className="h-4 w-4 bg-text transition-transform data-checked:translate-x-5 data-checked:bg-on-accent" />
    </BaseSwitch.Root>
    <span>
      <span className="block text-base font-semibold text-text">{label}</span>
      <span className="mt-1 block max-w-[62ch] text-[15px] leading-relaxed text-muted">{children}</span>
    </span>
  </label>
);
