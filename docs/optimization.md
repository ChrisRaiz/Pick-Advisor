# Optimization list

Ways to make Pick Advisor faster or smaller. Add a line whenever something is noticed or a shortcut is taken, and
move it to Done with the measured result once it's finished.

**When:** the big size items wait until every feature is built, since the text reader still has to learn new screens.
**Rule:** measure before and after, and run every saved test picture again after touching the text reader.

## Where the size is

Measured on 2026-12-31. The package is 35.4 MB with the pictures and clips and about 5.4 MB without them.

| Part | In the package | Notes |
| --- | --- | --- |
| Clips of heroes | 21 MB | Not in the repository. One is loaded when its hero is pointed at |
| Pictures of heroes, maps and ranks | 8.7 MB | Not in the repository. Each page loads only the ones it shows |
| Text reader, English data | 2.9 MB | Trained for all English text, and the app reads only names and numbers |
| Text reader, engine | 1.5 MB | Stored as text, which compresses worse than the plain file |
| Hero data | 0.4 MB | 1.5 MB once unpacked |
| All the app's code | 0.2 MB | 0.6 MB once unpacked |
| Fonts, icons, styles | 0.15 MB | |

## Smaller download

| Idea | Saves | Risk |
| --- | --- | --- |
| Shorter or smaller clips, or clips for fewer heroes | up to 21 MB | Less to see when pointing at a hero |
| Store the pictures as AVIF | about a third of their 8.7 MB, not measured | Slower to open without a graphics card |
| Smaller hero scenes, or only for the most played heroes | up to 4.8 MB | Less sharp in a large window |
| Remove the dictionaries from the English data | up to about 1.5 MB | Names may be read worse. Only keep it if every test picture still reads the same |
| Ship the text reader's engine as a plain `.wasm` file | about 0.5 MB | Overwolf has to allow loading it. Untested |
| Read numbers with the app's own digit shapes everywhere, and names by matching pictures | up to 4.4 MB, the whole text reader | Much work, and new hero names would need new pictures |
| Store hero data as lists in place of repeated names | about half of the unpacked size, less in the package | The script that prepares the data has to change too |
| Remove template leftovers: `modal.css`, unused icons, the old in-game page | under 0.05 MB | None, once the in-game window is rebuilt |
| Remove the Ctrl+F9 test pictures tool | very little | Needed until all screens are read. It has to go before release |

## Faster in a match

These matter most, because they compete with the game.

| Idea | Why |
| --- | --- |
| Measure processor and memory use with Overwatch running | Nothing here has been measured in a real match yet. Do this first |
| Load the text reader only when a screen has to be read, and close it afterwards | It keeps memory while idle |
| Read only the part of the screen that changed since the last picture | Most pictures in a row are the same |
| Take pictures less often in menus where nothing can be read | Each one costs time |
| Keep `background` and the small overlay windows free of React | Every window is a page of its own in memory. This is so today and should stay so |
| Close overlay windows that aren't in use instead of hiding them | A hidden window still takes memory |

## Faster windows

Measured on 2026-12-31 in a browser without graphics acceleration, which is how Overwolf runs the desktop window. Home
takes 30% of one processor core while the player looks at it (the turning hero 26%, the shining rank a few more), and draws
nothing once another program is in front. Not measured in
Overwolf yet.

| Idea | Why |
| --- | --- |
| Draw the living scene in a worker | It would keep typing and scrolling smooth on slow processors |
| Turn the hero in WebAssembly | Each pixel of the hero is placed by JavaScript today |
| Read the hero data file once | The stats pages parse the same file for each role, 3 times |
| Load only the chosen format and rank | The app needs 1 of 9 rank tables at a time, in 1 of 2 formats |
| Load the Heroes, Matches, Import and Setup pages when they're opened | Home doesn't need them. Worth it only if opening the window is slow in Overwolf |
| Use fonts from the app in the overlays, not from Google | `general.css` loads Roboto from the internet, which delays the first text and fails offline |
| Show long match lists in parts | Only 10 are shown today, so this matters once there's a full history page |
| Read only the new rows while the match list is scrolled | The match history import reads all seven rows each time, which takes about a second |
| Skip loading the stats again when nothing changed | They're loaded each time a page opens |

## Rules for new work

- The desktop window has no graphics card to help it. Whatever moves by itself has to be small or drawn at a
  low rate, and has to stop through `onWatched` when the player isn't looking. So nothing moves during a match.
- Icons and patterns are drawn in code or as SVG. Pictures are WebP or AVIF, at about the size they're shown, and the
  app has to work without them.
- One library for each job. A new one has to say what it adds to the size and what it replaces.

## Done

| Date | Change | Result |
| --- | --- | --- |
| 2026-12-31 | Release builds without source maps | Code about a third of the size |
| 2026-12-31 | anime.js in place of Motion, and own charts in place of Recharts | Desktop code from 971 KB to 470 KB |
| 2026-12-31 | Fonts of the desktop window come with the app, only the 3 styles in use | 68 KB, and works offline |
| 2026-12-31 | Living scene drawn 24 times a second in place of 30, without its empty left part | From 28% to 20% of one core |
| 2026-12-31 | The turning hero skips the empty part around it, and rests 3 times as long as each picture takes | About a quarter of one core at most. Slow processors get fewer pictures a second |
| 2026-12-31 | Removed Zdog together with the 3D gem | Desktop code from 470 KB to 451 KB |
| 2026-12-31 | Removed the template's wolf picture and background | 34 KB |
