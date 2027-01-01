import { animate, stagger } from 'animejs';
import { useEffect, useState } from 'react';
import type { ReactNode } from 'react';
import type { ImportResult } from '../../features/career-import/career-import';
import {
  clearImport, guideStep, importStatus, onGuideStep, onImportMatches, onImportResult, onImportStatus, sendImportCommand, takeImportMatches,
  takeImportResult
} from '../../features/career-import/career-state';
import { kWaiting } from '../../features/live-advice/live-match';
import { LivePage } from '../../features/live-advice/live-page';
import { liveNow, onLive } from '../../features/live-advice/live-state';
import type { MatchRecord } from '../../features/match-log/match-log';
import { deleteProfile, loadProfile } from '../../features/profile/profile';
import { Heroes } from '../../features/stats/heroes';
import { Home } from '../../features/stats/home';
import { loadStats } from '../../features/stats/load-stats';
import type { Stats } from '../../features/stats/load-stats';
import { Matches } from '../../features/stats/matches';
import { topHero } from '../../features/stats/top-hero';
import { useAnimation } from '../../lib/animate';
import { cn } from '../../lib/cn';
import { setThemeHero } from '../../lib/look';
import { ImportPage } from './import-page';
import { MatchCheck } from './match-check';
import { SettingsPage } from './settings-page';
import { SetupPage } from './setup-page';

const kPages = {
  Home: 'M3 11 12 3l9 8v10h-6v-7H9v7H3z',
  Live: 'M13 2 5 13.5h6L10 22l8.5-12H12.5z',
  Heroes: 'M12 3a4.5 4.5 0 1 1 0 9 4.5 4.5 0 0 1 0-9zM3.5 21c0-4 3.5-6.5 8.5-6.5s8.5 2.5 8.5 6.5z',
  Matches: 'M4 4l11 11M20 4 9 15M4 20l4-4M20 20l-4-4M3 14l7 7M21 14l-7 7',
  Import: 'M12 3v12M6.5 10l5.5 5.5 5.5-5.5M4 20.5h16',
  Setup: 'M4 7h9M19 7h1M4 17h1M11 17h9M16 4v6M8 14v6',
  Settings: 'M12 8.5a3.5 3.5 0 1 1 0 7 3.5 3.5 0 0 1 0-7zM12 2v3M12 19v3M2 12h3M19 12h3M5 5l2 2M17 17l2 2M19 5l-2 2M7 17l-2 2'
};

type Page = keyof typeof kPages;

const Rail = ({ page, busy, onOpen }: { page: Page, busy: Partial<Record<Page, string>>, onOpen: (page: Page) => void }) => (
  <nav aria-label="Pages" className="relative z-10 flex w-[92px] shrink-0 flex-col gap-1 border-r border-line/60 bg-black/45 pt-4">
    {(Object.keys(kPages) as Page[]).map(name => (
      <button
        key={name} type="button" aria-current={name === page ? 'page' : undefined} onClick={() => onOpen(name)}
        className={cn(
          'group relative flex flex-col items-center gap-1.5 overflow-hidden py-3 text-[13px] font-semibold transition-colors focus-visible:-outline-offset-2',
          name === page ? 'bg-linear-to-r from-accent/35 to-accent/5 text-text' : 'text-muted hover:bg-raised/60 hover:text-text', name === 'Settings' && 'mt-auto mb-4'
        )}
      >
        {name === page && <span className="absolute inset-y-0 -left-1.5 w-3 -skew-x-6 bg-accent" />}
        <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round" aria-hidden="true" className="transition-transform duration-200 group-hover:-translate-y-0.5 group-hover:scale-112">
          <path d={kPages[name]} pathLength={1} className="redraw" />
        </svg>
        {name}
        {busy[name] && <span role="img" aria-label={busy[name]} className="absolute top-2.5 right-5 h-2.5 w-2.5 rotate-45 bg-accent" />}
      </button>
    ))}
  </nav>
);

export function DesktopApp() {
  const [page, setPage] = useState<Page>('Home');
  const [stats, setStats] = useState<Stats>();
  const [error, setError] = useState('');
  // An import that finished while this window was closed is still waiting
  const [read, setRead] = useState<ImportResult | null>(null);
  // Matches from the game's history that wait to be checked
  const [found, setFound] = useState<MatchRecord[] | null>(null);
  // Setup stays open behind the other pages until it's saved or cancelled, so that nothing typed is lost
  const [isEditing, setEditing] = useState(false);
  const [status, setStatus] = useState(() => importStatus() || 'off');
  const [step, setStep] = useState(guideStep);
  const [hero, setHero] = useState<string>();
  const [live, setLive] = useState(() => liveNow() || kWaiting);
  const isOn = ['vote', 'playing'].includes(live.stage);
  const root = useAnimation<HTMLElement>(() => {
    if (!stats) {
      return;
    }

    animate('.rise', { opacity: [0, 1], y: [18, 0], duration: 420, delay: stagger(45), ease: 'outCubic' });
  }, [page, !stats]);

  const load = () => {
    setThemeHero(topHero(loadProfile())?.name);
    loadStats().then(setStats, e => {
      console.error('Could not load the stats:', e);
      setError(String(e?.message || e));
    });
  };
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

      const matches = takeImportMatches();

      if (matches) {
        setFound(matches);
        setPage('Import');
      }
    };

    onImportStatus(() => setStatus(importStatus() || 'off'));
    onGuideStep(() => setStep(guideStep()));
    onImportResult(check);
    onImportMatches(check);
    check();
    load();
  }, []);

  useEffect(() => onLive(() => setLive(liveNow() || kWaiting)), []);

  // Only from Home, so that it never takes away what the player is reading or typing
  useEffect(() => {
    if (isOn) {
      setPage(now => now === 'Home' ? 'Live' : now);
    }
  }, [isOn]);

  const pages: Partial<Record<Page, ReactNode>> = stats && {
    Home: <Home stats={stats} onImport={() => open('Import')} onType={() => open('Setup')} onMatches={() => open('Matches')} onHero={name => { setHero(name); open('Heroes'); }} />,
    Live: <LivePage live={live} />,
    Heroes: <Heroes stats={stats} chosen={hero} onChoose={setHero} />,
    Matches: <Matches {...stats} />,
    Import: found
      ? <MatchCheck matches={found} heroes={Object.keys(stats.roles)} onClosed={() => { setFound(null); open('Matches'); }} />
      : <ImportPage status={status} step={step} heroes={Object.keys(stats.roles)} onType={() => { sendImportCommand('stop'); open('Setup'); }} />,
    Settings: <SettingsPage hasProfile={!!stats.profile} hasMatches={stats.hasMatches} onMatchesDeleted={load} hero={topHero(stats.profile)?.name} onDelete={deleteAll} />
  };

  return (
    <div className="lit-page flex h-full">
      <Rail page={page} busy={{ Live: isOn && page !== 'Live' && 'Advice for your match', Import: found ? 'Matches to check' : status !== 'off' && 'Import running', Setup: read && 'Numbers to check' }} onOpen={open} />
      <main ref={root} className="relative min-w-0 flex-1">
        {error && <p role="alert" className="p-8">Your stats could not be loaded: {error}. Please restart the app.</p>}
        {page !== 'Setup' && (
          <div key={page} className="weave relative h-full overflow-y-auto px-8 py-7 [scrollbar-gutter:stable]">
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
