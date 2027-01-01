import {
  OWGames,
  OWGameListener,
  OWGamesEvents,
  OWHotkeys,
  OWWindow
} from '@overwolf/overwolf-api-ts';

import { kHotkeys, kWindowNames, kGameClassIds, kGamesFeatures } from "../../lib/consts";
import { toggleCapture } from "./capture";
import { MatchRecorder } from "../../features/match-log/match-log";
import { saveMatch } from "../../features/match-log/match-store";
import { liveMatch } from "../../features/live-advice/live-match";
import { setLive } from "../../features/live-advice/live-state";
import { CareerGuide } from "../../features/career-import/career-guide";
import { hideNotice, showNotice } from "../../lib/notice";
import { ScreenReader } from "../../features/match-screens/screen-reader";

import RunningGameInfo = overwolf.games.RunningGameInfo;
import WindowState = overwolf.windows.WindowStateEx;
import AppLaunchTriggeredEvent = overwolf.extensions.AppLaunchTriggeredEvent;

// The background controller holds all of the app's background logic - hence its name. it has
// many possible use cases, for example sharing data between windows, or, in our case,
// managing which window is currently presented to the user. To that end, it holds a dictionary
// of the windows available in the app.
// Our background controller implements the Singleton design pattern, since only one
// instance of it should exist.
class BackgroundController {
  private static _instance: BackgroundController;
  private _windows: Record<string, OWWindow> = {};
  private _gameListener: OWGameListener;
  private _gameEvents: OWGamesEvents;
  private _recorder = new MatchRecorder(match => {
    saveMatch(match).catch(e => console.error('Could not save match:', e));
  });

  private _reader = new ScreenReader(
    info => {
      this._recorder.info({ screen: info }, Date.now());
      this.showLive();
    },
    showNotice
  );

  private _guide = new CareerGuide(this._reader, () => {
    this._windows[kWindowNames.desktop].restore();
  });

  private constructor() {
    // Populating the background controller's window dictionary
    this._windows[kWindowNames.desktop] = new OWWindow(kWindowNames.desktop);
    this._windows[kWindowNames.inGame] = new OWWindow(kWindowNames.inGame);

    // Recording runs here because the in-game window can be closed mid-match
    this._gameEvents = new OWGamesEvents(
      {
        onInfoUpdates: info => {
          this._recorder.info(info, Date.now());
          this._reader.info(info);
          this._guide.update();
          this.showLive();
        },
        onNewEvents: e => {
          e.events.forEach(event => this._recorder.event(event.name, event.data, Date.now()));
          this.showLive();
        }
      },
      kGamesFeatures.get(kGameClassIds[0])
    );

    // When a a supported game game is started or is ended, toggle the app's windows
    this._gameListener = new OWGameListener({
      onGameStarted: this.toggleWindows.bind(this),
      onGameEnded: this.toggleWindows.bind(this)
    });

    OWHotkeys.onHotkeyDown(kHotkeys.capture, toggleCapture);
    OWHotkeys.onHotkeyDown(kHotkeys.toggle, () => this.toggleInGame());

    overwolf.extensions.onAppLaunchTriggered.addListener(
      e => this.onAppLaunchTriggered(e)
    );
  };

  // Implementing the Singleton design pattern
  public static instance(): BackgroundController {
    if (!BackgroundController._instance) {
      BackgroundController._instance = new BackgroundController();
    }

    return BackgroundController._instance;
  }

  // When running the app, start listening to games' status and decide which window should
  // be launched first, based on whether a supported game is currently running
  public async run() {
    // What was left from the last time the app ran
    this.showLive();
    this._gameListener.start();

    await this.showWindows();
  }

  // For the windows that show advice
  private showLive() {
    setLive(liveMatch(this._recorder.live()));
  }

  // The desktop window stays available during a game, for a second monitor
  private async showWindows() {
    const inGame = await this.isSupportedGameRunning();

    if (!inGame || await this.hasSecondMonitor()) {
      this._windows[kWindowNames.desktop].restore();
    }
  }

  // It only exists while it's shown, since a window costs the game memory and processing power
  private async toggleInGame() {
    const inGame = this._windows[kWindowNames.inGame];
    const { window_state } = await inGame.getWindowState();

    if (window_state === WindowState.NORMAL || window_state === WindowState.MAXIMIZED) {
      await inGame.close();
    } else {
      await inGame.restore();
    }
  }

  private hasSecondMonitor(): Promise<boolean> {
    return new Promise(resolve =>
      overwolf.utils.getMonitorsList(({ displays }) => resolve(displays.length > 1))
    );
  }

  private async onAppLaunchTriggered(e: AppLaunchTriggeredEvent) {
    console.log('onAppLaunchTriggered():', e);

    if (!e || e.origin.includes('gamelaunchevent')) {
      return;
    }

    await this.showWindows();
  }

  private toggleWindows(info: RunningGameInfo) {
    if (!info || !this.isSupportedGame(info)) {
      return;
    }

    if (info.isRunning) {
      this._gameEvents.start();
      this._guide.setGame(true);
    } else {
      this._gameEvents.stop();
      this._guide.setGame(false);
      this._reader.stop();
      hideNotice();
      this._recorder.stop();
      this.showLive();
      this._windows[kWindowNames.desktop].restore();
      this._windows[kWindowNames.inGame].close();
    }
  }

  private async isSupportedGameRunning(): Promise<boolean> {
    const info = await OWGames.getRunningGameInfo();

    return info && info.isRunning && this.isSupportedGame(info);
  }

  // Identify whether the RunningGameInfo object we have references a supported game
  private isSupportedGame(info: RunningGameInfo) {
    return kGameClassIds.includes(info.classId);
  }
}

BackgroundController.instance().run();
