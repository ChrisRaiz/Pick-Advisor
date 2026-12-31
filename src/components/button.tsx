import { Button as BaseButton } from '@base-ui/react/button';
import { cva } from 'class-variance-authority';
import type { VariantProps } from 'class-variance-authority';
import { cn } from '../lib/cn';

const styles = cva(
  'inline-flex shrink-0 cursor-pointer items-center justify-center rounded-lg font-medium whitespace-nowrap ' +
  'transition-colors select-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-text',
  {
    variants: {
      look: {
        main: 'h-10 bg-accent px-4 text-sm text-on-accent hover:bg-accent-soft',
        quiet: 'h-8 bg-transparent px-2.5 text-[13px] text-muted hover:bg-raised hover:text-text'
      }
    },
    defaultVariants: { look: 'main' }
  }
);

export const Button = ({ className, look, ...props }: BaseButton.Props & VariantProps<typeof styles>) =>
  <BaseButton className={cn(styles({ look }), className as string)} {...props} />;
