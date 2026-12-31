import { OWWindow } from '@overwolf/overwolf-api-ts';
import { loadBaseline } from '../advice/baseline';
import { CareerImport } from './career-import';
import type { GuideStep } from './career-import';
import {
  clearImport, onImportCommand, setGuideStep, setImportResult, setImportStatus
} from './career-state';
import { kWindowNames } from '../../lib/consts';
import type { ScreenReader } from '../match-screens/screen-reader';
import { readCareerPage, readHeroPage } from './career-pages';

// Runs the career import: starts only when the player asks, and shows only in menus
export class CareerGuide {
  private _reader: ScreenReader;
  private _onFinished: () => void;
  private _import: CareerImport | null = null;
  private _heroes: string[] = [];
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
      if (command === 'start' || command === 'startWithRanks') {
        await this.start(command === 'startWithRanks');
        return;
      }
      if (command === 'finish' && this._import) {
        setImportResult(this._import.result());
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
        // The Statistics page first, since its menus look like those of the Overview page
        const heroPage = await readHeroPage(worker, take, this._heroes);
        const page = heroPage ? null : await readCareerPage(worker, take);

        // The player may have stopped while the picture was being read
        if (this._isShown && this._import) {
          if (heroPage) {
            this._import.readHero(heroPage);
          } else {
            this._import.read(page);
          }

          const step = this._import.step();

          setGuideStep(step);
          this.log(step);
        }

        return !!heroPage || !!page;
      });
      this._windows.forEach(guide => guide.restore());
    } else {
      this._reader.setImport(null);
      this._windows.forEach(guide => guide.close());
    }
  }

  // Shows afterwards where an import got stuck
  private log({ title, checks, screen }: GuideStep) {
    const counts = checks.map(({ heroes, done }) => `${heroes}${done ? ' done' : ''}`).join(', ');
    const text = `Import: ${title} | ${screen} | ${counts}`;

    if (text !== this._lastLog) {
      this._lastLog = text;
      console.log(text);
    }
  }

  private async start(wantsRanks: boolean) {
    try {
      // Every format and rank lists the same heroes
      const { traits } = await loadBaseline('5v5', '');

      clearImport();
      this._heroes = Object.keys(traits);

      const roles: Record<string, string> = {};

      this._heroes.forEach(hero => { roles[hero] = traits[hero].role; });
      this._import = new CareerImport(this._heroes, roles, wantsRanks);
      this.update();
    } catch (e) {
      console.error('Could not start the import:', e?.message || e);
      setImportStatus('off');
    }
  }
}
