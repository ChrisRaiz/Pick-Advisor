import { OWWindow } from '@overwolf/overwolf-api-ts';
import type { Worker } from 'tesseract.js';
import { loadHeroes } from '../advice/baseline';
import { CareerImport } from './career-import';
import type { GuideStep } from './career-import';
import {
  clearImport, onImportCommand, setGuideStep, setImportMatches, setImportResult, setImportStatus
} from './career-state';
import { kWindowNames } from '../../lib/consts';
import type { ImportCommand } from './career-state';
import type { TakePicture } from '../../lib/picture';
import type { ScreenReader } from '../match-screens/screen-reader';
import { readCareerPage, readHeroPage } from './career-pages';
import { readHistoryPage } from './history-pages';
import { HistoryImport } from './match-history';
import { loadMatches } from '../match-log/match-store';

// Runs the career and match history imports: each starts only when the player asks,
// and shows only in menus
export class CareerGuide {
  private _reader: ScreenReader;
  private _onFinished: () => void;
  private _import: CareerImport | HistoryImport | null = null;
  private _heroes: string[] = [];
  private _maps: string[] = [];
  private _hasGame = false;
  private _isShown = false;
  private _lastLog = '';
  private _windows = [kWindowNames.guide, kWindowNames.pointer, kWindowNames.marks]
    .map(name => new OWWindow(name));

  constructor(reader: ScreenReader, onFinished: () => void) {
    this._reader = reader;
    this._onFinished = onFinished;
    // An import doesn't survive closing the app
    setImportStatus('off');

    onImportCommand(async command => {
      if (command.startsWith('start')) {
        await this.start(command);
        return;
      }
      if (command === 'skip') {
        // Shown right away, since the next picture can take a second
        if (this._import && this._isShown) {
          this._import.skip();
          setGuideStep(this._import.step());
        }

        return;
      }
      if (command === 'finish' && this._import) {
        if (this._import instanceof HistoryImport) {
          setImportMatches(this._import.result());
        } else {
          setImportResult(this._import.result());
        }

        this._onFinished();
      }

      this._import = null;
      this.update();
    });
  }

  public setGame(isRunning: boolean) {
    this._hasGame = isRunning;
    this.update();
  }

  // Call when the game's state may have changed. What was read so far is kept during a match.
  public update() {
    const show = !!this._import && this._hasGame && !this._reader.inMatch;

    setImportStatus(show ? 'running' : this._import ? 'waiting' : 'off');

    if (show === this._isShown) {
      return;
    }

    this._isShown = show;

    if (show) {
      setGuideStep(this._import.step());
      this._reader.setImport(async (worker, take) => {
        const current = this._import;
        const isFound = current instanceof HistoryImport
          ? await this.readHistory(current, worker, take) : await this.readCareer(current, worker, take);

        // The player may have stopped while the picture was being read
        if (this._isShown && this._import === current) {
          const step = current.step();

          setGuideStep(step);
          this.log(step);
        }

        return isFound;
      });
      this._windows.forEach(guide => guide.restore());
    } else {
      this._reader.setImport(null);
      this._windows.forEach(guide => guide.close());
    }
  }

  private async readCareer(career: CareerImport, worker: Worker, take: TakePicture): Promise<boolean> {
    // The Statistics page first, since its menus look like those of the Overview page
    const heroPage = await readHeroPage(worker, take, this._heroes);
    const page = heroPage ? null : await readCareerPage(worker, take);

    if (heroPage) {
      career.readHero(heroPage);
    } else {
      career.read(page);
    }

    return !!heroPage || !!page;
  }

  private async readHistory(history: HistoryImport, worker: Worker, take: TakePicture): Promise<boolean> {
    const page = await readHistoryPage(worker, take, this._maps, this._heroes);

    history.read(page, Date.now());

    return !!page;
  }

  // Shows afterwards where an import got stuck
  private log({ title, text: reason, checks, screen }: GuideStep) {
    const counts = checks.map(({ heroes, done }) => `${heroes}${done ? ' done' : ''}`).join(', ');
    const text = `Import: ${title} | ${screen} | ${counts}${title === 'Hold still' ? ` | ${reason}` : ''}`;

    if (text !== this._lastLog) {
      this._lastLog = text;
      console.log(text);
    }
  }

  private async start(command: ImportCommand) {
    try {
      const { traits, mapModes } = await loadHeroes();

      clearImport();
      this._heroes = Object.keys(traits);
      this._maps = Object.keys(mapModes);

      const roles: Record<string, string> = {};

      this._heroes.forEach(hero => { roles[hero] = traits[hero].role; });
      this._import = command === 'startHistory' ? new HistoryImport(this._heroes, await loadMatches())
        : new CareerImport(this._heroes, roles, command === 'startWithRanks');
      this.update();
    } catch (e) {
      console.error('Could not start the import:', e?.message || e);
      setImportStatus('off');
    }
  }
}
