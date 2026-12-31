import { Tabs as BaseTabs } from '@base-ui/react/tabs';
import { cn } from '../lib/cn';

export const Tabs = BaseTabs.Root;

export const TabList = ({ className, children, ...props }: BaseTabs.List.Props) => (
  <BaseTabs.List className={cn('relative isolate flex gap-1', className as string)} {...props}>
    {children}
    <BaseTabs.Indicator
      className="absolute inset-y-0 left-0 -z-10 w-(--active-tab-width) translate-x-(--active-tab-left) -skew-x-12 bg-accent/90 transition-all duration-200 motion-reduce:transition-none"
    />
  </BaseTabs.List>
);

export const Tab = ({ className, ...props }: BaseTabs.Tab.Props) => (
  <BaseTabs.Tab
    className={cn(
      'display inline-flex h-9 items-center gap-2 px-4 text-lg text-text/80 transition-colors hover:text-text data-active:text-on-accent focus-visible:-outline-offset-2',
      className as string
    )}
    {...props}
  />
);

export const TabPanel = BaseTabs.Panel;
