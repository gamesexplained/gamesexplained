# Spy Vs Spy — kit feedback

Written in the retrospective (`kit/skills/core/80-retro`). Which skill text
changed what the run did, what the skills and kit got wrong or left out,
what was changed, what needs a maintainer's decision, what cost the most
time, operating system and tool versions.

## Skill text that changed what I did

- `70-minisite`: "Sweep the whole input space, not a few plausible values": the scoring port was run against the game over 600,000 random events from scores near 0, below zero and near 9,999, which exercised the clumsy cap at 9,999 that the game's own play would rarely reach.
- `c64/steps`: "If the renderer lacks something the game does, extend it in `site/lib/c64.js` and in `frame.py test`": the game is NTSC-only, so NTSC went into the renderer and the frame test instead of the page.
- `60-verify`: "Start the sample check without asking": the contributor asked for one agent; the two checkers ran anyway, one at a time.

## Skill text since removed that changed what I did

- `60-verify`, as it read when this run was made (line 74 at commit 4fa5c82a, the Silver merge #266 on 10 October 2026; added by #152 and removed by #334 on 13 October 2026), said a bad first sample called for an audit of the whole listing before the page was published. The first sample found 12 of 60 wrong, so a full audit ran before the page, and a second sample measured 2 of 60.

## What was changed in the kit

- `kit/scripts/symbols_export.py`: this run fixed `coverage.py --live` failing with `ModuleNotFoundError: ports`; the Classic Adventure run fixed the same in main first, and main's version was kept when main was merged into this branch.
- `site/lib/c64.js`: `renderFrame` draws NTSC frames (263 lines of 65 cycles, 247 picture lines from line 28, the sprite fetch two cycles later, and the frame run from the line VICE's NTSC frame ends on, `capture.frame_ended_on_line`, round to the same line). PAL output is unchanged; `frame.py test` passes on PAL and NTSC.
- `kit/c64/frame.py`: `compare` takes the picture's first line and the line count from the frame, so NTSC's last lines wrap; `test` reads the machine's standard and moves its line-290 band to the last lines on NTSC; the window after a mid-line change of mode widens by eight pixels for each cycle the capture was unsure of the beam (`phase_cycles_uncertain`), which NTSC captures are.
- `site/lib/sid.js`: an `ntsc` option for `host` and `mount` (and `createSID`, `createPlayer`) runs the driver once an NTSC frame at the NTSC clock; `engine()` exports `NTSC_CLOCK` and `NTSC_FRAME_CYCLES`.
- `kit/c64/test_sid_ntsc.js`: new test of that option: 59.83 driver frames a second on NTSC and 50.12 on PAL, and a held note sounding at its pitch on each clock.
- `kit/skills/c64/tool-vice-mcp/SKILL.md` ("Recording what ran") and the header of `kit/c64/codemap.py`: the memmap record is ended by a snapshot load or a stop through the MCP server, so a code map is recorded in one session from boot without `frames()`; its ROM and RAM columns follow the address, not the banking. Both said the record was always on and complete, and on this run a map made after a snapshot load looked complete and was not.
- `kit/c64/codemap.py`, merged with main's change from the Classic Adventure run, which records RAM execution only so the KERNAL's boot code stays out of the map: the memmap marks execution ROM or RAM by address, so on 9 October 2026 Spy vs Spy's code at `$A000`-`$BFFF`, run with BASIC banked out ($01 = `$35`), was all marked ROM execute and absent under that mask. `dump` now counts the ROM-marked instructions in the ranges the processor port has banked out and says so, and `dump --under-rom` keeps them; it is not the default because the KERNAL's interrupt handler, run during a game's start-up after the zap, is marked the same way (seen live: `$EA31` and `$FF48` were kept by a first version that did it always). `kit/c64/test_codemap.py` tests the banking rule; the VICE skill says when to use the option.
- `kit/lessons/2026-10-09-spy-vs-spy.md`: building a routine's missing inputs with the game's own code in the simulator, and timing a game's seconds in frames.

## Candidates

None.

## Maintainer asks

- **Make `frame.py test` pass after the emulator has been switched to NTSC and back.** On 9 October 2026, with VICE v3.13.2 set to NTSC (`MachineVideoStandard` 2) and back to PAL (1), `frame.py test` failed by one pixel on line 138, 16 pixels after the `$D011` write that turns bitmap mode on, on a clean checkout of `main` as well as on this branch; a freshly started emulator passed, and so did the NTSC run with the capture's uncertainty allowed for. Something the standard switch leaves behind (the VIC-II model, or a timing resource) differs from a fresh start. Suggest that `frame.py test` set the machine's model and standard explicitly before capturing, or say in its output which model it ran on, so a run that switches standards cannot take this for a renderer fault. It cost this run about half an hour, including a check against `main`.
- **Save the regenerator2000 project after each annotation session.** This run's tools were stopped by a restart of the session's worker, and regenerator2000, started on the snapshot, came back with none of the annotations: the project lived only in its memory. `symbols.json` held everything, and `symbols_import.py` rebuilt the project with one label renamed (`j_FCE2` came back as `KERNAL_RESET_VECTOR`), but a run that had not exported since its last session would have lost that work. Suggest that `symbols_export.py` also save the disassembler's project into `work/`, and that `tools.py r2000` start from that project when it exists, saying so.

## What cost the most time

A note in the VICE tool skill that a snapshot load or an MCP stop ends the memmap record would have saved the hour spent on a code map that looked complete and was not.

## Operating system and tools

Linux 6.18 x86_64 in a cloud container without a display (Ubuntu 24.04 base); VICE v3.13.2 (vice-mcp, the Linux GUI release under `xvfb-run`), regenerator2000 0.9.20, Python 3.13, Node 22.22.0, Chromium 141.0.7390.37 from the container's Playwright install for the page checks.

## The Overview rebuild (21 December 2026)

- `70-minisite/overview.md`: "Read every score, date and quotation off the scanned page": the text layer gave Computer Entertainer's stars as `« * *!3/2/`, and only the scan showed 3½ and 3½. The chart Commodore User printed in September 1985 also turned out, on the scan, to be its chart for all machines.
- `kit/scripts/scan_find.py` found every page here except Ahoy!'s. The `Ahoy_Magazine_*` copies have no text layer, and in the `ahoy-magazine-NN` copies the text layer puts two spaces between words ("Spy  Vs.  Spy"), which the pattern `spy ?vs\.? ?spy` did not allow; `pdftotext` on their PDFs found both reviews. Matching any run of spaces where a pattern has one, or a line in `overview.md` saying to allow for it, would have saved the searches. The kit is not changed here.

## The Play tab (23 December 2026)

### Skill text that changed what I did

- `70-minisite/play.md`, "A demonstration is the test": the demonstration's one run holds the options, a whole game, the airport and the round back to the options, and it found the first five mistakes within minutes.
- `70-minisite/play.md`, "Test each routine alone first", used last instead, for the branches the sessions never took: it found a clip the sessions missed.

### What was changed in the kit

- `kit/c64/machine.js` and `kit/c64/lockstep.js`: `ntsc: true`, a C64 with 263 lines of 65 cycles, with `kit/c64/test_machine_ntsc.js`. Without it an NTSC-only game cannot be run beside its port. PAL machines are unchanged.
- `kit/lessons/2026-12-23-spy-vs-spy-play.md`.

### Candidates

- `kit/c64/c64run.js` and `site/lib/collide.js` still know the PAL frame only, so an NTSC game that loads as it plays, or that reads the sprite collisions, has no machine.
- A `Machine` made from a listing starts with the video chip's registers at 0. The KERNAL's text screen (`$D011` = `$1B`, `$D016` = `$C8`) is what a loader leaves, and a game that sets bits in them, as this one does, shows nothing and runs fast. A default of those values, or a warning when the display never comes on with `dma`, would have saved an hour.

## The other tabs (31 December 2026)

### Skill text that changed what I did

- `70-minisite`, "Show the thing the widget is about" and `75-review/reader.md`'s table of weak treatments: every widget here had been a table or a line drawing, and each became the game playing.
- `kit/lessons/2026-12-26-gauntlet-pages.md`, "Run a finished port on a level of the page's own", and `2026-12-26-way-of-the-exploding-fist-pages.md`, "play it by the thousand": the two together found the best things on Discoveries.
- `kit/scripts/port_pages.py`: six pages with one copy of the port each and nothing kept in step by hand.

### What was changed in the kit

- `kit/lessons/2026-12-31-spy-vs-spy-pages.md`.

### Candidates

- A browser check that presses a button which scrolls the page smoothly to a scene can fail once in many runs, with the scene standing still. CI's ten slowed runs failed once this way, at "RUN/STOP pauses". More than 400 slowed passes of that step at desktop width here did not repeat it, so the cause is inferred: stopping the scroll by hand gives the same failure, because a scene off the screen does not run. `page.emulateMedia({ reducedMotion: 'reduce' })` makes the page jump, and the step then passes even with that interruption. A line about it in `kit/scripts/play_browser.js`'s notes would save the next game the search.

### Operating system and tools

Ubuntu 24.04 in a cloud container, x86_64, two cores, node 22.24.0, Python 3.13.18 and the container's Chromium through Playwright. No emulator.
