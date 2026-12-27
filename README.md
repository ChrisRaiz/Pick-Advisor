# Pick Advisor

An [Overwolf](https://www.overwolf.com/) app for Overwatch that aims to recommend map votes, hero bans, picks, counters and swaps, based on game statistics, your match history and your career stats.

**Status:** early development. The app currently opens with Overwatch and displays live game events, and records each match on your PC. Recommendations are not built yet.

## Setup

You need [Node.js](https://nodejs.org/), the [Overwolf client](https://download.overwolf.com/install/Download) and an Overwolf account approved for development.

```
npm install
npm run build
```

Then load the app in Overwolf:

1. Open the Overwolf client settings and go to **Support** > **Development options**.
2. Click **Load unpacked extension** and select the `dist/` folder.

Changing the app name or author in `public/manifest.json` can stop the unpacked app from loading.

## Commands

| Command | What it does |
| --- | --- |
| `npm run build` | Builds to `dist/` and creates an `.opk` package in `releases/` |
| `npm run dev` | Rebuilds whenever a file changes |
| `npm test` | Runs the tests (needs Node.js 22.18 or newer) |
| `npm run build -- --env setVersion=0.1.1` | Sets the version in `package.json` and `public/manifest.json`, then builds |

## Project layout

- `public/`: manifest, icons, images and CSS
- `src/background/`: starts the app and decides which window to show
- `src/desktop/`: window shown when Overwatch is not running
- `src/in_game/`: window shown over the game
- `src/match-log.ts`: records each match as a raw timeline
- `src/match-store.ts`: saves recorded matches on the player's PC
- `src/consts.ts`: game ID, game events and hotkey name; keep these in step with the manifest
