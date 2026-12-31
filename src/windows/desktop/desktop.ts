import { AppWindow } from "../../lib/app-window";
import { kWindowNames } from "../../lib/consts";
import { loadMatches } from "../../features/match-log/match-store";
import { mapOf, recordingFile } from "../../features/match-log/recording";
import { isScreenReadingOn, setScreenReading } from "../../features/match-screens/screen-settings";
import { startImport } from "./import";
import { startSetup } from "./setup";
import { startStats } from "./stats";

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

  const newest = mapOf(matches[matches.length - 1]) || 'unknown map';

  return `Saved ${matches.length} match(es) to ${path}. Newest: ${newest}.`;
}

// The desktop window is the window displayed while game is not running.
new AppWindow(kWindowNames.desktop);
startSetup().then(startImport);
startStats();

const readScreen = document.getElementById('readScreen') as HTMLInputElement;

readScreen.checked = isScreenReadingOn();
readScreen.addEventListener('change', () => setScreenReading(readScreen.checked));

const status = document.getElementById('saveStatus');

document.getElementById('saveRecording').addEventListener('click', async () => {
  try {
    status.textContent = await saveRecording();
  } catch (e) {
    status.textContent = `Could not save the recording: ${e?.message || e}`;
  }
});
