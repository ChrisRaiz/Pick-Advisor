import { AlertDialog } from '@base-ui/react/alert-dialog';
import { useState } from 'react';
import { Backdrop } from '../../components/backdrop';
import { Button } from '../../components/button';
import { Card, Note } from '../../components/card';
import { PageTitle } from '../../components/page-title';
import { Switch } from '../../components/switch';
import { loadMatches } from '../../features/match-log/match-store';
import { mapOf, recordingFile } from '../../features/match-log/recording';
import { isScreenReadingOn, setScreenReading } from '../../features/match-screens/screen-settings';
import { isAnimationOn, setAnimation } from '../../lib/animate';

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

function DeleteStats({ onDelete }: { onDelete: () => void }) {
  return (
    <AlertDialog.Root>
      <AlertDialog.Trigger render={<Button look="second" />}>Delete my stats</AlertDialog.Trigger>
      <AlertDialog.Portal>
        <AlertDialog.Backdrop className="fixed inset-0 z-40 bg-black/70" />
        <AlertDialog.Popup className="panel fixed top-1/2 left-1/2 z-50 w-[480px] -translate-1/2 p-8 outline-none">
          <AlertDialog.Title className="display text-3xl">Delete my stats?</AlertDialog.Title>
          <AlertDialog.Description className="mt-3 text-[15px] leading-relaxed text-muted">
            This deletes your setup answers, ranks and all typed or imported stats, and can't be undone. Recorded matches are kept.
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

export function SettingsPage({ hasProfile, onDelete }: { hasProfile: boolean, onDelete: () => void }) {
  const [isReading, setReading] = useState(isScreenReadingOn);
  const [isMoving, setMoving] = useState(isAnimationOn);
  const [saved, setSaved] = useState('');
  const [isDeleted, setDeleted] = useState(false);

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
        <div className="grid grid-cols-2 gap-5">
          <Card title="Your recorded matches">
            <Note>Save them as a file in your Documents folder. Player names are left out.</Note>
            <Button look="second" className="self-start" onClick={() => saveRecording().then(setSaved, e => setSaved(`Could not save the recording: ${e?.message || e}`))}>Save recording</Button>
            <p role="status" className="text-sm wrap-anywhere">{saved}</p>
          </Card>
          <Card title="Your stats">
            <Note>Your setup answers, ranks, and everything typed or imported.</Note>
            <div>{hasProfile ? <DeleteStats onDelete={() => { onDelete(); setDeleted(true); }} /> : !isDeleted && <Note>Nothing is saved yet.</Note>}</div>
            <p role="status" className="text-sm">{isDeleted && !hasProfile ? 'Deleted. Set up again or import your stats whenever you like.' : ''}</p>
          </Card>
        </div>
      </div>
    </>
  );
}
