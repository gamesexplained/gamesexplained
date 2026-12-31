# Pitfall II — kit feedback

Written in the retrospective (`kit/skills/core/80-retro`). Which skill text
changed what the run did, what the skills and kit got wrong or left out,
what was changed, what needs a maintainer's decision, what cost the most
time, operating system and tool versions.

## Skill text that changed what I did

- `10-orient`: "A packed program may pass through several hand-overs": the first stop at the `ACTIVISION` file's entry ($86B2) was a second loader stage, so I traced on to its return into the cartridge's start ($8009) and took the hand-over there.
- `60-verify`: "A wrong comment is usually one belief written down more than once": the sample's wrong `on_floor` comment led to six other comments that shared the reading of the floor flag, corrected together.
- `70-minisite`: "Test each routine alone first": in the Play pass of 23 December 2026, the routines run beside the game's on random states from play found that `move_creatures` goes on from the new column after the rat's push (`go_right` leaves X changed), which the lockstep had not met in its first sessions.
- `70-minisite`: "hook the machine at the addresses involved and look for an interrupt between the store and the read": a one-bit difference in `$D010` after F1 was the interrupts of a two-frame stretch replayed after `main_body` read the register, not a port bug, and a checkpoint before the read put them in order.
- `70-minisite`: "Read every score, date and quotation off the scanned page": in the Overview pass of 21 December 2026, Commodore User's box showed four marks out of 5 and no overall, where the old page said "4 out of 5", and the two scores the old page took from Lemon64 were not in the scans searched, so they came off.

## What was changed in the kit

- `kit/lessons/2026-12-03-pitfall-ii.md`: two lessons, on map tables indexed with different offsets and on zone tables whose meaning a flag switches.
- `kit/skills/core/70-minisite/play.md`, "Leave a polling loop's cycles out of the costs": now also says to put a checkpoint on each side of a loop that polls, so the fit, which leaves out every stretch that polls, still prices the work beside the loop. `games/c64/castle-master`'s `port/scripts/fit-cost.js` leaves out every stretch that polls, as this game's did; here every pass polls twice, and the fit's error for a whole pass was measured on 16 passes of 33,000 until the checkpoints went in.
- `kit/lessons/2026-12-23-pitfall-ii.md`: a routine called inside a loop can change the loop's index.
- `kit/scripts/scan_find.py` (new, tested by `kit/scripts/test_scan_find.py`): searches an Internet Archive scan's `_djvu.xml` and prints the leaf, the link to that page and the address of its image. `kit/skills/core/70-minisite/overview.md` now points to it beside "Read every score, date and quotation off the scanned page". `games/c64/wizball` had to find its Zzap!64 pages from the `_djvu.xml` by hand too (its `agent-history.md`, 19 December 2026), and this pass did the same for five magazines.

## Candidates

- **Tables of one map indexed with different offsets.** The picture of each map cell was indexed three rows ahead of the cell's floor and contents, and the first comments gave all three the same row numbers; the sample's checker caught it. The skill would say, in `50-coverage` step 2: when two tables describe the same grid, compare their readers' index arithmetic before writing that they share an index. No other game folder could be named for it.

- **A position's unit is set by the routine that draws it.** The first run wrote that Harry floats back one pixel a frame; the draw code doubles `harry_x`, so it is two. Rebuilding the score widget from `st_hit` and the draw arithmetic caught it. The lesson `kit/lessons/2026-12-17-rescue-on-fractalus.md` already says to check a claim in the reader's arithmetic, so nothing new was written.

- **Which of the game's instructions the lockstep's sessions reach.** The lockstep runs the game's processor through `cpu.run` with maps of its own (a Proxy for `executed` with nest), so a test cannot pass an `executed` map to see which instructions its sessions reached; this run wrapped `CPU.prototype.run` to chain one (`games/c64/pitfall-ii/port/test/coverage.js`), and found eleven of Harry's states that 5,000 passes of random play never reached. An `executed` option on `Lockstep` would do it for every port. No other game folder could be named for it.

- **A demonstration that runs the port finds what the lockstep cannot.** The lockstep said the port was right; the pages' sentences about it were still wrong in five places (`agent-history.md`, 31 December 2026), and each showed at once when a scene had to act the sentence out and a test had to hold it to a number. `games/c64/gauntlet` corrected two claims the same way. The guidance already asks for the test, so nothing was changed.

## Maintainer asks

None.

## What cost the most time

Harry's 30 state handlers: a script in `kit/c64/` that logs a few zero-page bytes frame by frame under a scripted joystick (this run wrote one, `work/trace.py`) would have named the states in minutes instead of by reading every handler.

In the Overview pass of 21 December 2026, finding which page of each magazine held the review: the archive's search inside a book did not answer, the `_djvu.txt` has no page breaks and these items have no `_page_numbers.json`. `kit/scripts/scan_find.py` now does it in one command. Lemon64 and the Wayback Machine refused the cloud container, as `kit/skills/c64/c64-reference` records for Lemon64.

In the Play pass of 23 December 2026, pacing a port whose every pass polls: the fit adapted from `games/c64/potty-pigeon` leaves out a stretch that polls, so until each polling loop had a checkpoint on both sides it priced almost nothing, and its printed error was measured on 16 passes. `play.md` now says to bound each polling loop with checkpoints. Input given to the lockstep in `onFrame` reached the game in the middle of a stretch the port had already run, and F1 diverged at once; the lockstep's header says why, and `onPass` fixed it.

## Operating system and tools

A Claude cloud container on Ubuntu 24.04.5 x86_64, no display. vice-mcp v4.0.0 (`v4.0.0-linux-x86_64-gui.zip`), 57 of 57 in `check-emulator`, as `kit/c64/INSTALL.md` already records; the runtime libraries the container lacked were unpacked into `tools/vice-libs` as the notes say, after an `apt-get update`. regenerator2000 0.9.20 compiled from crates.io in about four minutes with `CARGO_HTTP_PROXY` and `CARGO_HTTP_CAINFO` set. The checker for the sample was meant to run on claude-fable-5-2, the strongest model the session offered; its first call failed for lack of usage credit, and it ran on claude-opus-5-5 instead.
