import { OWGames } from '@overwolf/overwolf-api-ts';
import { createWorker } from 'tesseract.js';
import type { Worker } from 'tesseract.js';
import { loadBaseline } from '../advice/baseline';
import type { Notice } from '../../lib/notice';
import { kHeight, kWidth } from '../../lib/picture';
import type { Area, TakePicture } from '../../lib/picture';
import { menuReader, readFinalScore } from './match-screens';
import type { ReadScreen, ScreenInfo } from './match-screens';
import { isScreenReadingOn } from './screen-settings';
import { scoreFits } from '../../lib/screen-text';

const kPauseMs = 1500;
// The ban names and final score are only readable for about three seconds
const kFastPauseMs = 200;
// The final score shows a few seconds after the result is reported
const kScoreMs = 15000;
// The ban results come about 30 seconds after the map vote, unless the lobby is cancelled
const kBansWaitMs = 90000;
const kBanSlots = 4;
// Pictures normally take well under this, and slower ones can miss a whole screen
const kSlowPictureMs = 1000;

const wait = (ms: number) => new Promise(resolve => setTimeout(resolve, ms));

// Captures only this area of the game. It stays in memory and is never saved as a file.
async function takePicture(area: Area): Promise<HTMLImageElement> {
  const startedAt = Date.now();
  const game = await OWGames.getRunningGameInfo();

  if (!game?.height) {
    throw new Error('The game window has no size');
  }

  const scale = game.height / kHeight;
  const crop = {
    x: Math.round((game.width - kWidth * scale) / 2 + area.x * scale),
    y: Math.round(area.y * scale),
    width: Math.round(area.width * scale),
    height: Math.round(area.height * scale)
  };

  return new Promise((resolve, reject) => overwolf.media.getScreenshotUrl(
    { roundAwayFromZero: true, crop } as overwolf.media.MemoryScreenshotParams,
    result => {
      if (!result.success) {
        reject(new Error(result.error));
        return;
      }

      const picture = new Image();

      picture.onload = () => {
        if (Date.now() - startedAt > kSlowPictureMs) {
          console.log(`Slow picture: ${Date.now() - startedAt} ms`);
        }

        resolve(picture);
      };
      picture.onerror = () => reject(new Error('The picture could not be opened'));
      picture.src = result.url;
    }
  ));
}

// Reads one picture for the career import, and tells whether its page is showing
export type ReadImport = (worker: Worker, take: TakePicture) => Promise<boolean>;

// Reads what the game shows but Overwolf doesn't report: the map vote, bans and final score.
// Everything runs on this PC.
export class ScreenReader {
  private _onRead: (info: ScreenInfo) => void;
  private _onNotice: (notice: Notice) => void;
  // Identifies the run in progress, so that starting or stopping ends the previous one
  private _run: object | null = null;
  private _inMenus = false;
  // The player has been asked to stay in the game
  private _waiting = false;
  private _hasBans = false;
  private _inMatch = false;
  private _import: ReadImport | null = null;

  constructor(onRead: (info: ScreenInfo) => void, onNotice: (notice: Notice) => void) {
    this._onRead = onRead;
    this._onNotice = onNotice;
  }

  // Call with every info update from the game
  public info(info: any) {
    const state = info?.game_info?.game_state;
    const outcome = info?.match_info?.match_outcome;

    if (state) {
      const inMatch = ['loading_screen_start', 'loading_screen_end', 'match_in_progress'].includes(state);

      this.setInMenus(!inMatch);
      this._inMatch = inMatch;
    }

    if (outcome) {
      this.watchScore(outcome);
    }
  }

  public get inMatch() {
    return this._inMatch;
  }

  // Reads the career pages too while in menus, until called with null
  public setImport(read: ReadImport | null) {
    this._import = read;

    // The game reports no state when it opens on the main menu
    if (read && !this._inMatch) {
      this.setInMenus(true);
    }
  }

  // Call when the game closes
  public stop() {
    this._run = null;
    this._inMenus = false;
    this._inMatch = false;
    this.release(this._hasBans ? 'done' : 'missed');
    this._hasBans = false;
  }

  private setInMenus(inMenus: boolean) {
    if (inMenus === this._inMenus) {
      return;
    }

    this.stop();
    this._inMenus = inMenus;

    if (inMenus) {
      this.watchMenus();
    }
  }

  // Tells the player that they can leave the game window again
  private release(notice: Notice) {
    if (this._waiting) {
      this._waiting = false;
      this._onNotice(notice);
    }
  }

  private hold(notice: Notice) {
    if (!this._waiting && isScreenReadingOn()) {
      this._waiting = true;
      this._onNotice(notice);
    }
  }

  private async watchMenus() {
    const { traits, mapModes } = await loadBaseline('5v5', '');
    const read = menuReader(Object.keys(mapModes), Object.keys(traits));
    let done = false;
    let lastSeen = 0;

    if (!this._inMenus) {
      return;
    }

    this.watch(async (worker, take) => {
      if (this._import && await this._import(worker, take)) {
        return {};
      }

      const info = isScreenReadingOn() ? await read(worker, take) : null;

      if (info) {
        lastSeen = Date.now();
        this._hasBans = !!info.bans;
      } else if (Date.now() - lastSeen > kBansWaitMs) {
        this.release('missed');
      }

      // With fewer bans, another name may still appear until the match loads
      if (info?.bans?.length === kBanSlots) {
        done = true;
        this.release('done');
      } else if (info && !done) {
        this.hold('menus');
      } else if (!info) {
        done = false;
      }

      return info;
    }, Infinity, kPauseMs);
  }

  private async watchScore(outcome: string) {
    let done = false;
    let previous = '';

    this.hold('score');
    await this.watch(async (worker, take) => {
      const info = done ? null : await readFinalScore(worker, take);

      if (info?.final_score) {
        const score = info.final_score.join('-');
        const isRepeated = score === previous;

        previous = score;

        // Digits change shape while the score fades, so it has to read the same twice in a row
        if (!isRepeated || !scoreFits(info.final_score, outcome)) {
          return {};
        }

        done = true;
        this.release('done');
      }

      return info;
    }, Date.now() + kScoreMs, kFastPauseMs);
  }

  private async watch(read: ReadScreen, endsAt: number, pause: number) {
    const run = this._run = {};
    let worker: Worker | undefined;
    let lastError = '';
    let lastRead = '';

    while (this._run === run && Date.now() < endsAt) {
      let showing = false;

      if (isScreenReadingOn() || this._import) {
        try {
          worker = worker || await createWorker('eng', 1, {
            workerPath: 'ocr/worker.min.js',
            corePath: 'ocr/tesseract-core-simd-lstm.wasm.js',
            langPath: 'ocr',
            workerBlobURL: false,
            cacheMethod: 'none'
          });

          const info = await read(worker, takePicture);
          const text = JSON.stringify(info || {});

          showing = !!info;

          if (this._run === run && text !== '{}' && text !== lastRead) {
            lastRead = text;
            console.log('Read from the screen:', text);
            this._onRead(info);
          }
        } catch (e) {
          // Expected while the game is minimised, so keep trying but log each problem once
          const message = String(e?.message || e);

          if (message !== lastError) {
            lastError = message;
            console.error('Could not read the screen:', message);
          }
        }
      }

      await wait(showing || this._import ? kFastPauseMs : pause);
    }

    worker?.terminate();

    if (this._run === run) {
      this._run = null;
      this.release('missed');
    }
  }
}
