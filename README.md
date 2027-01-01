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

- `public/`: manifest, icons, images and CSS. Pictures and clips of heroes, maps and ranks go in `public/art/`. They aren't in
  the repository, and the app shows plain colours without them
- `src/windows/`: one folder per Overwolf window; `background` starts the app and decides which others to show
- `src/features/advice/`: predictions, swaps and perks
- `src/features/live-advice/`: what's going on in the match, what earlier ones taught, and the Live page
- `src/features/career-import/`: guided import of career stats and the match history
- `src/features/match-log/`: records each match and saves it on the player's PC
- `src/features/match-screens/`: reads the map vote, bans and final score from the screen
- `src/features/profile/`: the player's answers, stats and play time
- `src/features/stats/`: the Home, Heroes and Matches pages, and the numbers behind them
- `src/components/`: shared React components
- `src/styles/`: fonts, colour themes, background styles and Tailwind for the desktop window
- `src/lib/`: shared tools; `consts.ts` has the game ID, game events and hotkey names, which must match the manifest

The desktop window is built with React. The small windows over the game stay plain TypeScript, to stay out of the game's way.

Windows use features, and features use `components` and `lib`, never the other way around. Tests sit beside the code they check.

[docs/optimization.md](docs/optimization.md) lists what could still be faster or smaller.
