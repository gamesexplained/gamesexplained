# Hunter's Moon — kit feedback

Written in the retrospective (`kit/skills/core/80-retro`). Which skill text
changed what the run did, what the skills and kit got wrong or left out,
what was changed, what needs a maintainer's decision, what cost the most
time, operating system and tool versions.

## Skill text that changed what I did

- `70-minisite`: "A shape the game paints into the screen itself is drawn by the game's own routine on the kit's processor": the Levels tab first drew only the workers' starting cells; this sent me to run the game's `workers` and `cells_place` on C64Cpu, which builds every level's city as the ship finds it.
- `70-minisite`: "A shape the game animates plays at the game's rate": the Graphics tab's ship layer, explosion, starcell and gates were stills on a sheet; they now play at the rates their counters give (every fourth or sixth frame).
- `60-verify`: "The emulator is a second opinion, not an oracle": the start-level trick was described as read at power-on until a live test showed it read as the title returns; the comments and facts were fixed.
- `70-minisite`: "The game's own driver run on the kit's processor counts as a port": the sound buttons run both of the game's drivers on C64Cpu, with `test_sound.js` checking every write.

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
