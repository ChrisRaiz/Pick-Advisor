import { Tabs as BaseTabs } from '@base-ui/react/tabs';
import { cn } from '../lib/cn';

export const Tabs = BaseTabs.Root;

export const TabList = ({ className, children, ...props }: BaseTabs.List.Props) => (
  <BaseTabs.List className={cn('relative flex gap-1', className as string)} {...props}>
    {children}
    <BaseTabs.Indicator
      className="absolute bottom-0 left-0 h-0.5 w-(--active-tab-width) translate-x-(--active-tab-left) rounded-full bg-accent transition-all duration-200 motion-reduce:transition-none"
    />
  </BaseTabs.List>
);

export const Tab = ({ className, ...props }: BaseTabs.Tab.Props) => (
  <BaseTabs.Tab
    className={cn(
      'h-10 cursor-pointer rounded-t-md bg-transparent px-4 text-sm font-medium text-muted transition-colors',
      'hover:text-text data-active:text-text focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-text',
      className as string
    )}
    {...props}
  />
);

export const TabPanel = BaseTabs.Panel;
