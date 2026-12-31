import { Button as BaseButton } from '@base-ui/react/button';
import { cva } from 'class-variance-authority';
import type { VariantProps } from 'class-variance-authority';
import { cn } from '../lib/cn';

const styles = cva(
  'inline-flex shrink-0 items-center justify-center gap-2 whitespace-nowrap transition select-none active:scale-97 disabled:opacity-50',
  {
    variants: {
      look: {
        main: 'display cut-small sheen h-11 bg-accent px-6 text-xl text-on-accent hover:bg-accent-soft focus-visible:outline-on-accent',
        second: 'display cut-small sheen h-11 bg-raised px-6 text-xl text-text hover:bg-line',
        quiet: 'h-8 rounded px-2.5 text-sm font-semibold text-muted hover:bg-raised hover:text-text'
      }
    },
    defaultVariants: { look: 'main' }
  }
);

export const Button = ({ className, look, ...props }: BaseButton.Props & VariantProps<typeof styles>) =>
  <BaseButton className={cn(styles({ look }), className as string)} {...props} />;
