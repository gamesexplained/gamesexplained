# Hunter's Moon — kit feedback

Written in the retrospective (`kit/skills/core/80-retro`). Which skill text
changed what the run did, what the skills and kit got wrong or left out,
what was changed, what needs a maintainer's decision, what cost the most
time, operating system and tool versions.

## Skill text that changed what I did

- `70-minisite`: "A shape the game paints into the screen itself is drawn by the game's own routine on the kit's processor": the Levels tab first drew only the workers' starting cells; this sent me to run the game's `workers` and `cells_place` on C64Cpu, which builds every level's city as the ship finds it.
- `70-minisite`: "A shape the game animates plays at the game's rate": the Graphics tab's ship layer, explosion, starcell and gates were stills on a sheet; they now play at the rates their counters give (every fourth or sixth frame).
- `60-verify`: "The emulator is a second opinion, not an oracle": the start-level trick was described as read at power-on until a live test showed it read as the title returns; the comments and facts were fixed.
- `70-minisite`: "The driver run on the kit's processor counts as a port": the sound buttons run both of the game's drivers on C64Cpu, with `test_sound.js` checking every write.

## What was changed in the kit

None.

## Candidates

- **Game code run on the kit's processor over a mid-play snapshot.** The
  Levels tab ran the game's worker routines over the listing's memory,
  which is a snapshot taken during level 1. The cities came out plausible
  and wrong: the workers' own counters (`$9C65`-`$9C84`) held their
  mid-play values, which the level's set-up resets elsewhere. It was
  caught only by printing the snapshot's real map beside the simulated
  one. The skill would say: when you run a game routine on the kit's
  processor for a picture, list the addresses it reads and writes
  (`cpu.call` takes `reads` and `writes`), find which of them carry state
  between calls, and set them as the game's own set-up does before
  trusting the picture; compare one case with the emulator.

## Maintainer asks

- **Give `kit/c64/snapshot.py` a reader for the VIC and SID registers.** The run needed the ship's sprite colours and multicolour flags; the snapshot reader returns RAM only, so they came from the writes recorded in a frame capture (`work/frame-*.json`), which took a detour of about twenty minutes. A `snapshot.io(path)` returning `$D000`-`$D02E` and the SID's registers from the VSF's VIC-II and SID modules would answer it directly; it goes in `kit/c64/snapshot.py`, with a line in `kit/c64/README.md`.
- **Say in `shoot.js`'s usage that built pages live at `_site/<platform>/<slug>/`, not `_site/games/...`.** The first browser check of this run shot three 404 pages without an error. A non-200 response should fail the script (`kit/scripts/shoot.js`).

## What cost the most time

A note in `70-minisite` that game code run over a snapshot carries the snapshot's mid-play state would have saved the most: the wrong cities looked right.

## Operating system and tools

Ubuntu 24.04.5 LTS on x86_64, in a cloud session. VICE vice-mcp v4.0.0
(`v4.0.0-linux-x86_64-gui.zip`, 57 of 57 checks), its runtime libraries
in `tools/vice-libs`; regenerator2000 0.9.20 built with cargo into
`tools/cargo`. Node and Python as the container gave them.

## The Overview rebuild (21 December 2026)

- **`scan_find.py` needs a second copy of an issue when the first's text layer is
  garbled.** Zzap!64 34's review page was not found in `zzap64-magazine-034`,
  whose text layer reads the page as noise, and was found at once in
  `zzapp_64_issue_034_600dpi`. Searching every copy of an issue the archive
  holds, not only the first, would save the step. No kit files were changed.
- **A full-page Playwright screenshot of a tall built page dropped the lower
  sections**, leaving them blank though the DOM showed them visible. Setting the
  viewport to the page's height and taking an ordinary screenshot drew them.

## The Play tab (24 December 2026)

### Skill text that changed what I did

- `70-minisite`: "Read what the interrupt writes through one function": the interrupt here steers the ship while the main loop draws the world, and the shared bytes were listed before the port was written.
- `70-minisite`: "Compare the pictures as well as the memory": the lower panel was cut short on the page with every byte in step.

### What was changed in the kit

- `kit/lessons/2026-12-24-hunters-moon-play.md`. No script or skill.

### Candidates

- `kit/c64/lockstep.js`, `lookahead`: it saves and restores a whole machine
  for each stretch that reads one of `irqBytes` or voice 3's oscillator. A
  port that yields no bare turn and no `{ cycles }` can run the machine itself
  on to its next stop: `ls.lookahead = () => { ls.toStop(); return ls.ib.live; }`
  (`port/test/lockstep.js`). 260 frames went from 21.1 seconds to 1.9, with the
  same comparisons. An option of the lockstep, refused when the port yields
  such a turn, would give it to every port that names each turn. Only this
  game shows it here.

### What cost the most time

- Placing the page's interrupts to the cycle. A handler's mean cost, charged
  when it is called, is right over a frame and wrong at the line where its
  writes race the beam.

Ubuntu 24.04 in a cloud container, x86_64, two cores, node 22.24.0 and the
container's Chromium. No emulator was installed: the game ran on the kit's
C64 only.

## The pages again (26 December 2026)

### Skill text that changed what I did

- `70-minisite`, "Design the demonstrations": "a view the game never gives" led to drawing whole levels at once, and those pictures led to the false starcells and the darkcells on Discoveries.
- `70-minisite`: "A sprite the game animates plays in place at the game's rate wherever a page shows it, in a table as much as a widget": the tables' bricks, gates and starcells are animated.

### What was changed in the kit

- Nothing. No script or skill.

### Candidates

- A game with a Play tab has its demonstrations half made. Its port, run
  without the clock and with a level set up by the game's own routine, gave
  this game's six pages some twenty of them from one file (`port/page/lab.js`).
  `70-minisite/play.md` could say so. Only this game shows it here.
- Nothing compares a Levels tab's colours with a frame of the game. The colours
  here were the wrong way round from the day the page was written.

### What cost the most time

- Tests of a page that act before its data has loaded, or while a widget is off
  the screen and so stands still.

## A canvas that stands still can pass `pictures()`

`pictures(canvas, ms) > 1` also counts the first drawing on an empty canvas. The panels on the
Graphics page were drawn once and then stood still, because the demonstration never cleared the flag
the game clears before each redraw (`starcells_done`). The browser check passed whenever its look
began before that first drawing, and failed on CI in 1 slowed run of 8, which read as a timing
fault. `pages-browser.js` now waits until the canvas has something on it, then asks for movement in
two separate looks. `kit/scripts/play_browser.js` could do the same in `pictures()`, or offer a
`moves()` that does.

## A button for a silent effect reached CI

What we did: gave Discoveries a button that plays effect 5 by itself, and ran the
four checks `AGENTS.md` lists before a commit, with the game's own tests. What
happened: CI's "Every music button sounds" failed, because effect 5 never opens
its voice's envelope: it is only the ring-modulation source for effect 6. The
check was right, and it found a wrong sentence on the page. `kit/skills/c64/steps`
names the command (`node kit/c64/sid_check.js _site <page>`), but the list of
checks to run before every commit does not. A possible fix: have `AGENTS.md`,
step 5, say to run a changed page's `sid_check.js` and `*-browser.js` as well.
