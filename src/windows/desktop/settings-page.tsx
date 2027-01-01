import { AlertDialog } from '@base-ui/react/alert-dialog';
import { useState } from 'react';
import { Backdrop } from '../../components/backdrop';
import { Button } from '../../components/button';
import { Card, Note } from '../../components/card';
import { PageTitle } from '../../components/page-title';
import { Switch } from '../../components/switch';
import { deleteMatches, loadMatches } from '../../features/match-log/match-store';
import { mapOf, recordingFile } from '../../features/match-log/recording';
import { isScreenReadingOn, setScreenReading } from '../../features/match-screens/screen-settings';
import { isAnimationOn, setAnimation } from '../../lib/animate';
import { kPatterns, kThemes, lookNow, setLook } from '../../lib/look';
import type { Look } from '../../lib/look';

function writeFile(path: string, content: string): Promise<void> {
  return new Promise((resolve, reject) => overwolf.io.writeFileContents(
    path, content, overwolf.io.enums.eEncoding.UTF8, false,
    result => result.success ? resolve() : reject(new Error(result.error))
  ));
}

async function saveRecording(): Promise<string> {
  const matches = await loadMatches();

  if (!matches.length) {
    return 'No matches recorded yet. Play one with Pick Advisor open, then try again.';
  }

  const { name, content } = recordingFile(matches);
  const path = `${overwolf.io.paths.documents}\\Pick Advisor\\${name}`;

  await writeFile(path, content);

  return `Saved ${matches.length} ${matches.length === 1 ? 'match' : 'matches'} to ${path}. ` +
    `Newest: ${mapOf(matches[matches.length - 1]) || 'unknown map'}.`;
}

function Delete({ what, text, onDelete }: { what: string, text: string, onDelete: () => void }) {
  return (
    <AlertDialog.Root>
      <AlertDialog.Trigger render={<Button look="second" />}>{`Delete my ${what}`}</AlertDialog.Trigger>
      <AlertDialog.Portal>
        <AlertDialog.Backdrop className="fixed inset-0 z-40 bg-black/70" />
        <AlertDialog.Popup className="panel fixed top-1/2 left-1/2 z-50 w-[480px] -translate-1/2 p-8 outline-none">
          <AlertDialog.Title className="display text-3xl">{`Delete my ${what}?`}</AlertDialog.Title>
          <AlertDialog.Description className="mt-3 text-[15px] leading-relaxed text-muted">
            {text} This can't be undone.
          </AlertDialog.Description>
          <div className="mt-6 flex gap-3">
            <AlertDialog.Close render={<Button onClick={onDelete} />}>Yes, delete</AlertDialog.Close>
            <AlertDialog.Close render={<Button look="second" className="bg-line hover:bg-panel" />}>Keep them</AlertDialog.Close>
          </div>
        </AlertDialog.Popup>
      </AlertDialog.Portal>
    </AlertDialog.Root>
  );
}

// Small previews to choose from. Each one wears its own colours or background style.
function LookChoice({ look, title, names }: { look: Look, title: string, names: Record<string, string> }) {
  const [chosen, setChosen] = useState(() => lookNow(look));

  return (
    <fieldset>
      <legend className="mb-3 text-base font-semibold text-text">{title}</legend>
      <div className="grid auto-cols-fr grid-flow-col gap-3">
        {Object.entries(names).map(([name, label]) => (
          <label key={name} className="group block text-sm text-muted has-checked:text-text">
            <input
              type="radio" name={look} value={name} checked={chosen === name} className="peer sr-only"
              onChange={() => { setLook(look, name); setChosen(name); }}
            />
            <span
              aria-hidden="true" {...{ [`data-${look}`]: name }}
              className="lit-page relative block h-20 overflow-hidden rounded-[3px] border border-line transition group-hover:-translate-y-0.5 group-hover:border-muted peer-checked:outline-2 peer-checked:outline-offset-2 peer-checked:outline-accent peer-focus-visible:outline-2 peer-focus-visible:outline-offset-4 peer-focus-visible:outline-text"
            >
              {/* Drawn three times over, since one is too faint to compare at this size */}
              <span className="absolute inset-0 [background-image:var(--pattern),var(--pattern),var(--pattern)]" />
              {look === 'theme' && (
                <span className="absolute inset-x-3 bottom-0 flex h-11 flex-col gap-1.5 border border-b-0 border-line bg-panel p-2">
                  <span className="h-2 w-3/5 -skew-x-12 bg-accent" />
                  <span className="h-1 w-4/5 bg-muted/60" />
                  <span className="h-1 w-2/5 bg-muted/60" />
                </span>
              )}
            </span>
            <span className="mt-2 block">{label}</span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}

export function SettingsPage({ hasProfile, hasMatches, hero, onDelete, onMatchesDeleted }: {
  hasProfile: boolean, hasMatches: boolean, hero?: string, onDelete: () => void, onMatchesDeleted: () => void
}) {
  const [isReading, setReading] = useState(isScreenReadingOn);
  const [isMoving, setMoving] = useState(isAnimationOn);
  const [matchesNote, setMatchesNote] = useState('');
  const [isDeleted, setDeleted] = useState(false);

  const removeMatches = () => deleteMatches().then(() => {
    setMatchesNote('Deleted.');
    onMatchesDeleted();
  }, e => setMatchesNote(`Could not delete the matches: ${e?.message || e}`));

  return (
    <>
      <Backdrop map="Rialto" isDim />
      <div className="relative flex flex-col gap-6">
        <PageTitle note="Everything Pick Advisor knows is stored on this PC, and nothing is sent anywhere.">Settings</PageTitle>
        <Card title="How it works">
          <Switch label="Read the map vote, bans and final score from the game screen" checked={isReading} onChange={on => { setScreenReading(on); setReading(on); }}>
            Overwolf doesn't report these. While you're in menus and right after a match, the app looks at the game window
            for them. The pictures are never saved and never leave this PC.
          </Switch>
          <Switch label="Animations" checked={isMoving} onChange={on => { setAnimation(on); setMoving(on); }}>
            Heroes, backgrounds and whatever you point at move. It all stops while you use another program, so it takes
            nothing from your matches. The Windows setting for less motion turns it off as well.
          </Switch>
        </Card>
        <Card title="Look">
          <LookChoice look="theme" title="Colours" names={{ ...kThemes, hero: hero ? `Match ${hero}` : kThemes.hero }} />
          <Note>The first one wears the colours of your most played hero this season, and changes when they do.</Note>
          <LookChoice look="pattern" title="Background style" names={kPatterns} />
        </Card>
        <div className="grid grid-cols-2 gap-5">
          <Card title="Your matches">
            <Note>Recorded while you play, or imported from your match history. A saved file goes in your Documents folder and leaves out player names.</Note>
            <div className="flex flex-wrap gap-3">
              <Button look="second" onClick={() => saveRecording().then(setMatchesNote, e => setMatchesNote(`Could not save the file: ${e?.message || e}`))}>Save as a file</Button>
              {hasMatches && <Delete what="matches" text="This deletes every recorded and imported match. Your stats are kept." onDelete={removeMatches} />}
            </div>
            <p role="status" className="text-sm wrap-anywhere">{matchesNote}</p>
          </Card>
          <Card title="Your stats">
            <Note>Your setup answers, ranks, and everything typed or imported.</Note>
            <div>{hasProfile ? <Delete what="stats" text="This deletes your setup answers, ranks and all typed or imported stats. Your matches are kept." onDelete={() => { onDelete(); setDeleted(true); }} /> : !isDeleted && <Note>Nothing is saved yet.</Note>}</div>
            <p role="status" className="text-sm">{isDeleted && !hasProfile ? 'Deleted. Set up again or import your stats whenever you like.' : ''}</p>
          </Card>
        </div>
      </div>
    </>
  );
}
