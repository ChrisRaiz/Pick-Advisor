# Optimization list

Ways to make Pick Advisor faster or smaller. Add a line whenever something is noticed or a shortcut is taken, and
move it to Done with the measured result once it's finished.

**When:** the big size items wait until every feature is built, since the text reader still has to learn new screens.
**Rule:** measure before and after, and run every saved test picture again after touching the text reader.

## Where the size is

Measured on 2026-12-31. The package is 22.3 MB with the pictures and clips and about 5.2 MB without them.

| Part | In the package | Notes |
| --- | --- | --- |
| Clips of heroes | 11 MB | Not in the repository. One is loaded when its hero is pointed at |
| Pictures of heroes, maps and ranks | 6.1 MB | Not in the repository. Each page loads only the ones it shows |
| Text reader, English data | 2.9 MB | Trained for all English text, and the app reads only names and numbers |
| Text reader, engine | 1.5 MB | Stored as text, which compresses worse than the plain file |
| Hero data | 0.4 MB | 1.6 MB once unpacked, of which a page loads 0.3 MB |
| All the app's code | 0.2 MB | 0.6 MB once unpacked |
| Fonts, icons, styles | 0.15 MB | |

## Smaller download

| Idea | Saves | Risk |
| --- | --- | --- |
| Shorter clips, or clips for fewer heroes | up to 11 MB | Less to see when pointing at a hero |
| Smaller hero scenes, or only for the most played heroes | up to 3.2 MB | Less sharp in a large window |
| Ship the text reader's engine as a plain `.wasm` file | about 0.5 MB | Overwolf has to allow loading it. Untested |
| Read numbers with the app's own digit shapes everywhere, and names by matching pictures | up to 4.4 MB, the whole text reader | Much work, and new hero names would need new pictures |
| Store hero data as lists in place of repeated names | about half of the unpacked size, less in the package | The script that prepares the data has to change too |
| Remove the old in-game page with its styles and icons | under 0.05 MB | None, once the in-game window is rebuilt |
| Remove the Ctrl+F9 test pictures tool | very little | Needed until all screens are read. It has to go before release |

## Faster in a match

These matter most, because they compete with the game.

| Idea | Why |
| --- | --- |
| Measure processor and memory use with Overwatch running | Nothing here has been measured in a real match yet. Do this first |
| Load the text reader only when a screen has to be read, and close it afterwards | It keeps memory while idle |
| Read only the part of the screen that changed since the last picture | Pixels that stay the same aren't read twice anymore, but one change makes the app read that whole part again |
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
| Load the Heroes, Matches, Import and Setup pages when they're opened | Home doesn't need them. Worth it only if opening the window is slow in Overwolf |
| Show long match lists in parts | Only 10 are shown today, so this matters once there's a full history page |
| Read only the new rows while the match list is scrolled | | Read only the new rows while the match list is scrolled | The match history import reads all seven rows after each scroll, which takes about a second | all seven rows each time, which takes about a second |

## Tried and not worth it

| Idea | Why not |
| --- | --- |
| Remove the dictionaries from the English data, 1.6 MB | Reading 79 pictures again, it missed "New Queen Street" in a match list and lost the space in a date |
| Blend four pixels of the turning hero in one step | 7% faster, which isn't worth the longer code |
| Replace the libraries of the desktop window | React is 210 KB of its 490 KB, and the interface parts, animations and style helper 150 KB. All are in use, and the whole code is only 0.2 MB of the package |
| Look up the depth of the turning hero once per pixel | About 20% faster, but up to 2% of the hero's pixels are visibly off |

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
| 2026-12-31 | Hero clips of 320x400 in place of 384x480, and compressed more. They're shown at about 260 pixels wide | From 21.7 MB to 11 MB, and 30% fewer pixels to play |
| 2026-12-31 | Scenes, maps and portraits as AVIF | From 7 MB to 4.7 MB at the same quality, and they open as fast |
| 2026-12-31 | Hero data in one file for what's the same everywhere, and one for each format and rank | A page loads 320 KB in place of 2.6 MB, and the background 48 KB in place of 874 KB |
| 2026-12-31 | The text reader remembers what it read by its pixels | An unchanged match list takes 100 ms in place of 1070 ms, and an unchanged menu 13 ms in place of 61 ms |
| 2026-12-31 | The numbers of all matches are kept until one is saved or deleted | With 300 matches, opening a page no longer stops the window for about 0.2 s |
| 2026-12-31 | The in-game window keeps its last 200 lines, and uses fonts from Windows | It no longer grows during a match, and asks nothing from the internet |
| 2026-12-31 | Removed `modal.css` and four unused icons | 27 KB |
| 2026-12-31 | Exact names of heroes and maps skip the search for misread letters | Preparing the advice with 300 matches takes 45 ms in place of 400 ms |
| 2026-12-31 | The Live page prepares the advice again only after a match was saved | Once per match in place of three times |
| 2026-12-31 | The in-game window opens with its hotkey only, and closes in place of being minimised | One window less during a match. Its memory hasn't been measured in Overwolf |
