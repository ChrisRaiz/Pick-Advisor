import { useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { Backdrop } from '../../components/backdrop';
import { Button } from '../../components/button';
import { Card, Note } from '../../components/card';
import { DataTable } from '../../components/data-table';
import { PageTitle } from '../../components/page-title';
import { Tab, TabList, TabPanel, Tabs } from '../../components/tabs';
import { numberText } from '../../features/career-import/career-import';
import type { GuideStep } from '../../features/career-import/career-import';
import { sendImportCommand } from '../../features/career-import/career-state';
import type { ImportStatus } from '../../features/career-import/career-state';
import { cn } from '../../lib/cn';
import { MatchTable } from './match-check';

const kWaiting = 'Open Overwatch and stay in the main menu. The guide continues by itself after a match.';

type Box = [x: number, y: number, width: number, height: number];

const kProfilePage: Box[] = [
  [6, 20, 228, 15], [6, 48, 61, 73], [72, 55, 80, 28], [72, 86, 80, 28],
  ...[55, 66, 77, 88, 99, 110].map((y): Box => [159, y, 73, 8])
];

const kTabsInGame: Box[] = [0, 1, 2, 3, 4].map(i => [14 + i * 27, 3, 22, 5]);
const kReports: Box[] = [...kTabsInGame, [6, 20, 228, 15], [6, 47, 40, 6], [6, 54, 40, 6], [6, 61, 40, 6], ...[47, 56, 65, 74, 83, 92, 101].map((y): Box => [54, y, 175, 8])];

interface ImportStep {
  title: string;
  text: string;
  boxes: Box[];
  click?: Box;
}

// Where things are on each page, with what to click marked. In place of pictures of the game.
const kSteps: ImportStep[] = [
  { title: 'Open your Career Profile', text: 'From the main menu.', boxes: [[10, 26, 80, 20], [10, 104, 145, 18]], click: [220, 3, 14, 12] },
  {
    title: 'Show two lists', text: 'Games Won and Win Percentage. Each hero gets a tick, and you can stop at the first zero.',
    boxes: kProfilePage, click: [195, 47, 39, 7]
  },
  {
    title: 'Same for last season', text: 'Then, if you like, Time Played for All Modes, and the Statistics page of each hero.',
    boxes: kProfilePage, click: [110, 40, 39, 7]
  },
  {
    title: 'Check the numbers', text: 'Nothing is used until you save.',
    boxes: [24, 43, 62, 81, 100].flatMap((y): Box[] => [[20, y, 95, 10], [135, y, 34, 10], [180, y, 34, 10]])
  }
];

const kMatchSteps: ImportStep[] = [
  { title: 'Open your match history', text: 'In your Career Profile, choose History, then Game Reports.', boxes: kReports.slice(0, 6), click: [6, 54, 40, 6] },
  { title: 'Open a ranked match', text: 'Click it so that its border glows, then click View Game Reports. You can skip any match.', boxes: kReports, click: [54, 56, 175, 8] },
  {
    title: 'Add your own stats', text: 'Optional: choose Personal, then each hero you played and All Heroes.',
    boxes: [[14, 3, 22, 5], [41, 3, 22, 5], ...[26, 56, 86].flatMap((y): Box[] => [[49, y, 60, 28], [111, y, 60, 28]])], click: [6, 36, 40, 6]
  },
  kSteps[3]
];

const Drawing = ({ boxes, click }: { boxes: Box[], click?: Box }) => (
  <svg viewBox="0 0 240 135" aria-hidden="true" className="block w-full border-b border-line bg-linear-to-br from-raised to-page">
    <rect width="240" height="17" fill="var(--color-page)" />
    {!boxes.some(([, y]) => y < 17) && [8, 48, 88, 128].map(x => <rect key={x} x={x} y="6" width="30" height="5" fill="var(--color-line)" />)}
    {boxes.map(([x, y, width, height]) => <rect key={`${x} ${y}`} x={x} y={y} width={width} height={height} fill="var(--color-line)" />)}
    {click && <rect x={click[0]} y={click[1]} width={click[2]} height={click[3]} fill="var(--color-accent)" fillOpacity=".35" stroke="var(--color-accent)" strokeWidth="2" />}
    {click && <path d="M0 0v17l4.2-4 3 6.5 3-1.3-3-6.5h6z" transform={`translate(${click[0] + click[2] / 2 - 2} ${click[1] + click[3] / 2})`} fill="var(--color-text)" stroke="var(--color-black)" />}
  </svg>
);

const Fact = ({ title, children }: { title: string, children: ReactNode }) => (
  <div>
    <dt className="text-base font-semibold">{title}</dt>
    <dd className="mt-1 text-[15px] leading-relaxed text-muted">{children}</dd>
  </div>
);

const Steps = ({ steps }: { steps: ImportStep[] }) => (
  <ol className="grid grid-cols-2 gap-4 min-[1500px]:grid-cols-4">
    {steps.map(({ title, text, boxes, click }, i) => (
      <li key={title} className="panel overflow-hidden">
        <Drawing boxes={boxes} click={click} />
        <div className="flex gap-4 p-5">
          <span className="display grid h-10 w-9 shrink-0 -skew-x-6 place-items-center bg-accent text-2xl text-on-accent">{i + 1}</span>
          <div>
            <h2 className="display text-2xl">{title}</h2>
            <p className="mt-1.5 text-[15px] leading-snug text-muted">{text}</p>
          </div>
        </div>
      </li>
    ))}
  </ol>
);

// The same for both imports
const kGoes = 'It stays on this PC, and nothing is sent anywhere. Pictures of the page are never saved as files and are dropped once read.';
const kClicks = 'You do. The app never controls the game, and you can stop at any time.';

const Intro = ({ onType }: { onType: () => void }) => (
  <Tabs defaultValue="stats" className="flex flex-col gap-6">
    <PageTitle note="Open a few pages in Overwatch, and the app reads the numbers for you.">Import</PageTitle>
    <TabList aria-label="What to import" className="self-start">
      <Tab value="stats">Hero stats</Tab>
      <Tab value="matches">Match history</Tab>
    </TabList>
    <TabPanel value="stats"><StatsIntro onType={onType} /></TabPanel>
    <TabPanel value="matches"><MatchesIntro /></TabPanel>
  </Tabs>
);

const MatchesIntro = () => (
  <div className="grid grid-cols-[1fr_380px] items-start gap-6">
    <div className="flex min-w-0 flex-col gap-6">
      <Steps steps={kMatchSteps} />
      <Card title="Before you start">
        <dl className="grid grid-cols-2 gap-x-8 gap-y-5">
          <Fact title="What it reads">
            Each ranked match you open: the map, score, date, length, the heroes you played and your own numbers. The
            Teams page is never read, since it shows other players.
          </Fact>
          <Fact title="Where it goes">{kGoes}</Fact>
          <Fact title="Why">So the advice knows how you do on each map and mode, which your career totals don't say.</Fact>
          <Fact title="Who does the clicking">{kClicks}</Fact>
        </dl>
      </Card>
    </div>
    <section className="panel flex flex-col gap-5 p-6">
      <p className="text-lg leading-snug font-semibold">The game clears this list with every patch</p>
      <p className="text-[15px] leading-relaxed text-muted">
        Matches you played with Pick Advisor open are recorded already and don't need this. Import the others before the next patch.
      </p>
      <Button onClick={() => sendImportCommand('startHistory')}>Start import</Button>
    </section>
  </div>
);

function StatsIntro({ onType }: { onType: () => void }) {
  const [wantsRanks, setWantsRanks] = useState<boolean>();
  const [isMissing, setMissing] = useState(false);
  const first = useRef<HTMLInputElement>(null);
  const start = () => {
    setMissing(wantsRanks === undefined);

    if (wantsRanks === undefined) {
      first.current.focus();
    } else {
      sendImportCommand(wantsRanks ? 'startWithRanks' : 'start');
    }
  };

  return (
    <div className="grid grid-cols-[1fr_380px] items-start gap-6">
      <div className="flex min-w-0 flex-col gap-6">
        <Steps steps={kSteps} />
        <Card title="Before you start">
          <dl className="grid grid-cols-2 gap-x-8 gap-y-5">
            <Fact title="What it reads">
              Your ranked wins and win rate on each hero, this season and last season. If you like, also your rank in each
              season, your all-time hours on each hero, and your exact games and averages from each hero's Statistics page.
            </Fact>
            <Fact title="Where it goes">{kGoes}</Fact>
            <Fact title="Why">So the advice fits you before the app has seen many of your matches.</Fact>
            <Fact title="Who does the clicking">{kClicks}</Fact>
          </dl>
        </Card>
      </div>
      <section className="panel flex flex-col gap-5 p-6">
        <fieldset className="flex flex-col gap-3">
          <legend className="mb-3 text-lg leading-snug font-semibold">Have you been ranked in three or more seasons?</legend>
          {([['Yes, read my rank in each season too', true], ['No, skip that', false]] as const).map(([label, value]) => (
            <label key={label} className={cn('flex items-center gap-3 border border-line px-4 py-3 text-[15px] hover:border-muted', wantsRanks === value && 'border-accent bg-accent/10')}>
              <input
                ref={value ? first : undefined} type="radio" name="wantsRanks" className="h-4 w-4 accent-accent"
                checked={wantsRanks === value} onChange={() => { setWantsRanks(value); setMissing(false); }}
              />
              {label}
            </label>
          ))}
          <p className="text-sm leading-relaxed text-muted">It takes one more menu choice for each older season, and draws your rank through the seasons.</p>
          <p role="alert" className="text-sm font-semibold text-bad">{isMissing ? 'Please answer this first.' : ''}</p>
        </fieldset>
        <Button onClick={start}>Start import</Button>
        <Button look="quiet" onClick={onType}>Type them instead</Button>
      </section>
    </div>
  );
}

// Follows the guide in the game, with room for every number
function Live({ step, heroes: names }: { step: GuideStep | null, heroes: string[] }) {
  const all: GuideStep['checks'] = step?.checks || [];
  // The hero pages have their own numbers, so they get no column
  const checks = all.filter(({ total }) => !total);
  const heroes = Array.from(new Set(checks.flatMap(({ values }) => values.map(([hero]) => hero))));

  return (
    <div className="flex flex-col gap-6">
      <div className="flex items-end justify-between gap-6">
        <div role="status"><PageTitle note={step ? step.text : kWaiting}>{step ? step.title : 'Waiting for Overwatch'}</PageTitle></div>
        <Button look="second" onClick={() => sendImportCommand('stop')}>Stop import</Button>
      </div>
      {step && (
        <p className="text-[15px] text-muted">
          {step.screen ? `The app sees: ${step.screen}.` : "The app doesn't see a page it can read yet."}
        </p>
      )}
      <div className="grid grid-cols-[330px_1fr] items-start gap-5">
        {all.length > 0 && (
          <Card title="Progress">
            <ul className="flex flex-col gap-1.5">
              {all.map(({ name, heroes: count, done, isActive, total }) => (
                <li key={name} className="relative overflow-hidden bg-raised/60 py-2.5 pr-3 pl-6 text-[15px]">
                  <span className={cn('absolute inset-y-0 -left-1.5 w-4 -skew-x-12', done ? 'bg-good' : isActive ? 'bg-accent' : 'bg-line')} />
                  <span className={cn('block', isActive && 'font-semibold')}>{name}</span>
                  <span className="block text-sm text-muted">
                    {total ? `${done ? '✓ ' : ''}${count} of ${total}` : step.matches ? `${count} read` : done ? `✓ Finished, ${count} heroes`
                      : isActive ? `Reading, ${count} so far` : count ? `Unfinished, ${count} so far` : 'Not started'}
                  </span>
                </li>
              ))}
            </ul>
          </Card>
        )}
        <Card title="Read so far" className={all.length ? undefined : 'col-span-2'}>
          {step?.matches?.length ? <MatchTable matches={step.matches} heroes={names} /> : heroes.length ? (
            <DataTable
              head={['Hero', ...checks.map(({ name }) => name)]}
              rows={heroes.map(hero => [hero, ...checks.map(({ list, values, done }) => {
                const found = values.find(([name]) => name === hero);

                return found ? numberText(list, found[1]) : done ? '0' : '';
              })])}
            />
          ) : <Note>{step?.matches ? 'Each match shows up here once its report is read.' : 'Each hero shows up here once their number is read.'}</Note>}
        </Card>
      </div>
    </div>
  );
}

export const ImportPage = ({ status, step, heroes, onType }: { status: ImportStatus, step: GuideStep | null, heroes: string[], onType: () => void }) => (
  <>
    <Backdrop map="Numbani" isDim />
    <div className="relative">{status === 'off' ? <Intro onType={onType} /> : <Live step={status === 'running' ? step : null} heroes={heroes} />}</div>
  </>
);
