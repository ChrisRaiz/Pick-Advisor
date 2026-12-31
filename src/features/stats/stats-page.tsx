import '../../styles/app.css';
import { LazyMotion, MotionConfig, domAnimation } from 'motion/react';
import * as m from 'motion/react-m';
import { useEffect, useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { Button } from '../../components/button';
import { Tab, TabList, TabPanel, Tabs } from '../../components/tabs';
import { Heroes } from './heroes';
import { loadStats } from './load-stats';
import type { Stats } from './load-stats';
import { Matches } from './matches';
import { Overview } from './overview';

const kTabs = { Overview, Heroes, Matches };

function StatsPage({ onClose }: { onClose: () => void }) {
  const [stats, setStats] = useState<Stats>();
  const [error, setError] = useState('');
  const title = useRef<HTMLHeadingElement>(null);

  useEffect(() => {
    title.current.focus();
    loadStats().then(setStats, e => {
      console.error('Could not load the stats:', e);
      setError(String(e?.message || e));
    });
  }, []);

  return (
    <LazyMotion features={domAnimation}>
      <MotionConfig reducedMotion="user">
        <Tabs defaultValue="Overview" className="flex h-full flex-col bg-page font-sans text-text">
          <header className="flex items-center gap-6 border-b px-8 pt-3">
            <h1 ref={title} tabIndex={-1} className="text-xl font-bold outline-none">Your stats</h1>
            <TabList>{Object.keys(kTabs).map(name => <Tab key={name} value={name}>{name}</Tab>)}</TabList>
            <Button look="quiet" className="ml-auto" onClick={onClose}>Back to home</Button>
          </header>
          <div className="min-h-0 flex-1 overflow-y-auto px-8 py-6">
            {error && <p role="alert" className="text-sm">Your stats could not be loaded: {error}</p>}
            {stats && Object.entries(kTabs).map(([name, Panel]) => (
              <TabPanel key={name} value={name} className="mx-auto max-w-[1280px] outline-none">
                <m.div initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.18 }}>
                  <Panel {...stats} />
                </m.div>
              </TabPanel>
            ))}
          </div>
        </Tabs>
      </MotionConfig>
    </LazyMotion>
  );
}

// Shows the page in this element until the player goes back
export function showStats(element: HTMLElement, onClosed: () => void) {
  const root = createRoot(element);

  root.render(<StatsPage onClose={() => { root.unmount(); onClosed(); }} />);
}
