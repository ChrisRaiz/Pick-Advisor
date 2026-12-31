import { animate, stagger } from 'animejs';
import { useEffect, useState } from 'react';
import type { ReactNode } from 'react';
import type { ImportResult } from '../../features/career-import/career-import';
import {
  clearImport, guideStep, importStatus, onGuideStep, onImportResult, onImportStatus, sendImportCommand, takeImportResult
} from '../../features/career-import/career-state';
import { deleteProfile } from '../../features/profile/profile';
import { kRankRoles, rankNow } from '../../features/profile/ranks';
import { Heroes } from '../../features/stats/heroes';
import { Home } from '../../features/stats/home';
import { loadStats } from '../../features/stats/load-stats';
import type { Stats } from '../../features/stats/load-stats';
import { Matches } from '../../features/stats/matches';
import { tierColour } from '../../features/stats/tier-colour';
import { useAnimation } from '../../lib/animate';
import { cn } from '../../lib/cn';
import { ImportPage } from './import-page';
import { SettingsPage } from './settings-page';
import { SetupPage } from './setup-page';

const kPages = {
  Home: 'M3 11 12 3l9 8v10h-6v-7H9v7H3z',
  Heroes: 'M12 3a4.5 4.5 0 1 1 0 9 4.5 4.5 0 0 1 0-9zM3.5 21c0-4 3.5-6.5 8.5-6.5s8.5 2.5 8.5 6.5z',
  Matches: 'M4 4l11 11M20 4 9 15M4 20l4-4M20 20l-4-4M3 14l7 7M21 14l-7 7',
  Import: 'M12 3v12M6.5 10l5.5 5.5 5.5-5.5M4 20.5h16',
  Setup: 'M4 7h9M19 7h1M4 17h1M11 17h9M16 4v6M8 14v6',
  Settings: 'M12 8.5a3.5 3.5 0 1 1 0 7 3.5 3.5 0 0 1 0-7zM12 2v3M12 19v3M2 12h3M19 12h3M5 5l2 2M17 17l2 2M19 5l-2 2M7 17l-2 2'
};

type Page = keyof typeof kPages;

const Rail = ({ page, busy, onOpen }: { page: Page, busy: Partial<Record<Page, string>>, onOpen: (page: Page) => void }) => (
  <nav aria-label="Pages" className="flex w-[92px] shrink-0 flex-col gap-1 bg-black/25 pt-4">
    {(Object.keys(kPages) as Page[]).map(name => (
      <button
        key={name} type="button" aria-current={name === page ? 'page' : undefined} onClick={() => onOpen(name)}
        className={cn(
          'relative flex flex-col items-center gap-1.5 overflow-hidden py-3 text-[13px] font-semibold transition-colors focus-visible:-outline-offset-2',
          name === page ? 'bg-tier/20 text-text' : 'text-muted hover:bg-raised/60 hover:text-text', name === 'Settings' && 'mt-auto mb-4'
        )}
      >
        {name === page && <span className="absolute inset-y-0 -left-1.5 w-3 -skew-x-6 bg-tier" />}
        <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round" aria-hidden="true"><path d={kPages[name]} /></svg>
        {name}
        {busy[name] && <span role="img" aria-label={busy[name]} className="absolute top-2.5 right-5 h-2.5 w-2.5 rotate-45 bg-accent" />}
      </button>
    ))}
  </nav>
);

// The best of the player's ranks, which gives the window its colour
const bestRank = ({ profile }: Stats) => [...kRankRoles, 'Open Queue'].map(ladder => rankNow(profile, ladder))
  .reduce((best, rank) => rank && rank.value > (best?.value ?? -1) ? rank : best, undefined)?.name;

export function DesktopApp() {
  const [page, setPage] = useState<Page>('Home');
  const [stats, setStats] = useState<Stats>();
  const [error, setError] = useState('');
  // An import that finished while this window was closed is still waiting
  const [read, setRead] = useState<ImportResult | null>(null);
  // Setup stays open behind the other pages until it's saved or cancelled, so that nothing typed is lost
  const [isEditing, setEditing] = useState(false);
  const [status, setStatus] = useState(() => importStatus() || 'off');
  const [step, setStep] = useState(guideStep);
  const root = useAnimation<HTMLElement>(() => {
    if (!stats) {
      return;
    }

    animate('.rise', { opacity: [0, 1], y: [18, 0], duration: 420, delay: stagger(45), ease: 'outCubic' });
  }, [page, !stats]);

  const load = () => loadStats().then(setStats, e => {
    console.error('Could not load the stats:', e);
    setError(String(e?.message || e));
  });
  const open = (next: Page) => {
    setPage(next);
    setEditing(isEditing || next === 'Setup');
    // A match can have ended since
    load();
  };
  const closeSetup = () => {
    setEditing(false);
    setRead(null);
    setPage('Home');
    load();
  };
  const deleteAll = () => {
    sendImportCommand('stop');
    clearImport();
    deleteProfile();
    setEditing(false);
    setRead(null);
    load();
  };

  useEffect(() => {
    const check = () => {
      const result = takeImportResult();

      if (result) {
        setRead(result);
        setEditing(true);
        setPage('Setup');
      }
    };

    onImportStatus(() => setStatus(importStatus() || 'off'));
    onGuideStep(() => setStep(guideStep()));
    onImportResult(check);
    check();
    load();
  }, []);

  useEffect(() => {
    const colour = stats && tierColour(bestRank(stats));

    // Where the theme reads it, so on the whole page
    document.documentElement.style.setProperty('--tier', colour || null);
  }, [stats]);

  const pages: Partial<Record<Page, ReactNode>> = stats && {
    Home: <Home stats={stats} onImport={() => open('Import')} onType={() => open('Setup')} onMatches={() => open('Matches')} />,
    Heroes: <Heroes {...stats} />,
    Matches: <Matches {...stats} />,
    Import: <ImportPage status={status} step={step} onType={() => { sendImportCommand('stop'); open('Setup'); }} />,
    Settings: <SettingsPage hasProfile={!!stats.profile} onDelete={deleteAll} />
  };

  return (
    <div className="lit-page flex h-full">
      <Rail page={page} busy={{ Import: status !== 'off' && 'Import running', Setup: read && 'Numbers to check' }} onOpen={open} />
      <main ref={root} className="relative min-w-0 flex-1">
        {error && <p role="alert" className="p-8">Your stats could not be loaded: {error}. Please restart the app.</p>}
        {page !== 'Setup' && (
          <div key={page} className="h-full overflow-y-auto px-8 py-7 [scrollbar-gutter:stable]">
            <div className="mx-auto max-w-[1360px]">{pages?.[page]}</div>
          </div>
        )}
        {stats && isEditing && (
          <div hidden={page !== 'Setup'} className="h-full">
            <SetupPage key={read ? 'check' : 'type'} profile={stats.profile} roles={stats.roles} read={read} onClosed={closeSetup} />
          </div>
        )}
      </main>
    </div>
  );
}
